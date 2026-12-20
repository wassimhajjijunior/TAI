"""Retry helper for external AI APIs (Mistral, Groq, HuggingFace) on free-tier rate limits."""

import logging
import random
import time
from collections.abc import Callable
from typing import TypeVar

logger = logging.getLogger(__name__)

T = TypeVar("T")

_RETRYABLE_MARKERS = ("429", "rate limit", "rate_limited", "too many requests", "503", "502", "timed out")


def is_retryable(error: Exception) -> bool:
    status = getattr(error, "status_code", None)
    if status in (429, 502, 503):
        return True
    message = str(error).lower()
    return any(marker in message for marker in _RETRYABLE_MARKERS)


def with_retry(
    call: Callable[[], T],
    *,
    what: str,
    attempts: int = 5,
    base_delay_seconds: float = 2.0,
) -> T:
    """Run `call`, retrying rate-limit / transient errors with exponential backoff."""
    for attempt in range(1, attempts + 1):
        try:
            return call()
        except Exception as error:
            if attempt == attempts or not is_retryable(error):
                raise
            delay = base_delay_seconds * (2 ** (attempt - 1)) + random.uniform(0, 1)
            logger.warning(
                "%s failed (attempt %d/%d): %s. Retrying in %.1fs",
                what, attempt, attempts, str(error)[:160], delay,
            )
            time.sleep(delay)
    raise RuntimeError("unreachable")
