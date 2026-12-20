"""Single entry point for embeddings; the provider is chosen with EMBEDDING_PROVIDER."""

import os

from ...core.env import load_local_env_if_present
from .constants import EMBEDDING_DIMENSION

DEFAULT_EMBEDDING_PROVIDER = "mistral"
SUPPORTED_EMBEDDING_PROVIDERS = ("mistral", "huggingface")


def embedding_provider() -> str:
  load_local_env_if_present()
  provider = os.getenv("EMBEDDING_PROVIDER", "").strip().lower() or DEFAULT_EMBEDDING_PROVIDER
  if provider not in SUPPORTED_EMBEDDING_PROVIDERS:
    raise RuntimeError(
      f"Unsupported EMBEDDING_PROVIDER '{provider}'; expected one of {SUPPORTED_EMBEDDING_PROVIDERS}"
    )
  return provider


def request_embeddings(texts: list[str]) -> list[list[float]]:
  if not texts:
    return []

  if embedding_provider() == "huggingface":
    from .hf_client import request_embeddings as request_provider_embeddings
  else:
    from .mistral_client import (
      request_mistral_embeddings as request_provider_embeddings,
    )

  vectors = request_provider_embeddings(texts)
  validate_embeddings(vectors, expected_count=len(texts))
  return vectors


def validate_embeddings(vectors: list[list[float]], expected_count: int) -> None:
  if len(vectors) != expected_count:
    raise RuntimeError(f"Embedding payload count mismatch: expected {expected_count}, got {len(vectors)}")
  for vector in vectors:
    if len(vector) != EMBEDDING_DIMENSION:
      raise RuntimeError(f"Embedding dimension mismatch: expected {EMBEDDING_DIMENSION}, got {len(vector)}")
