from types import SimpleNamespace

import pytest

from src.services.embedding import client as embedding_client
from src.services.embedding import mistral_client
from src.services.embedding.constants import EMBEDDING_DIMENSION


class _FakeEmbeddings:
  def __init__(self) -> None:
    self.calls: list[list[str]] = []

  def create(self, model: str, inputs: list[str]) -> SimpleNamespace:
    self.calls.append(inputs)
    # Returned out of order on purpose: the client must sort by index.
    items = [
      SimpleNamespace(index=i, embedding=[float(len(text))] * EMBEDDING_DIMENSION)
      for i, text in enumerate(inputs)
    ]
    return SimpleNamespace(data=list(reversed(items)))


@pytest.fixture
def fake_mistral(monkeypatch: pytest.MonkeyPatch) -> _FakeEmbeddings:
  fake = _FakeEmbeddings()
  monkeypatch.setattr(mistral_client, "create_mistral_client", lambda: SimpleNamespace(embeddings=fake))
  monkeypatch.setenv("EMBEDDING_PROVIDER", "mistral")
  return fake


def test_mistral_splits_large_batches_and_keeps_order(fake_mistral: _FakeEmbeddings) -> None:
  texts = ["x" * (i + 1) for i in range(mistral_client.MISTRAL_MAX_INPUTS_PER_REQUEST + 3)]

  vectors = embedding_client.request_embeddings(texts)

  assert [len(call) for call in fake_mistral.calls] == [mistral_client.MISTRAL_MAX_INPUTS_PER_REQUEST, 3]
  assert [vector[0] for vector in vectors] == [float(len(text)) for text in texts]


def test_empty_input_makes_no_call(fake_mistral: _FakeEmbeddings) -> None:
  assert embedding_client.request_embeddings([]) == []
  assert fake_mistral.calls == []


def test_rejects_unknown_provider(monkeypatch: pytest.MonkeyPatch) -> None:
  monkeypatch.setenv("EMBEDDING_PROVIDER", "openai")
  with pytest.raises(RuntimeError, match="Unsupported EMBEDDING_PROVIDER"):
    embedding_client.request_embeddings(["hello"])


def test_rejects_wrong_dimension() -> None:
  with pytest.raises(RuntimeError, match="dimension mismatch"):
    embedding_client.validate_embeddings([[0.0] * 768], expected_count=1)
