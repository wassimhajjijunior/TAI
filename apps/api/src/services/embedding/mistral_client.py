import os

from ...core.retry import with_retry
from ..ocr.client import create_mistral_client

MISTRAL_DEFAULT_EMBEDDING_MODEL = "mistral-embed"
# Keeps each request well under Mistral's per-request token budget for ~500-token chunks.
MISTRAL_MAX_INPUTS_PER_REQUEST = 16


def _embedding_model_name() -> str:
  return os.getenv("MISTRAL_EMBEDDING_MODEL", "").strip() or MISTRAL_DEFAULT_EMBEDDING_MODEL


def request_mistral_embeddings(texts: list[str]) -> list[list[float]]:
  client = create_mistral_client()
  model_name = _embedding_model_name()
  vectors: list[list[float]] = []
  for start in range(0, len(texts), MISTRAL_MAX_INPUTS_PER_REQUEST):
    sub_batch = texts[start : start + MISTRAL_MAX_INPUTS_PER_REQUEST]
    response = with_retry(
      lambda inputs=sub_batch: client.embeddings.create(model=model_name, inputs=inputs),
      what="Mistral embeddings",
    )
    ordered = sorted(response.data, key=lambda item: item.index)
    vectors.extend([float(value) for value in item.embedding] for item in ordered)
  return vectors
