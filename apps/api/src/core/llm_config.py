"""Single place for the Groq chat model, so a retired model is a one-line change (or GROQ_MODEL in .env)."""

import os

DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b"


def groq_model() -> str:
    return os.getenv("GROQ_MODEL", "").strip() or DEFAULT_GROQ_MODEL


def groq_model_kwargs() -> dict[str, str]:
    """Extra ChatGroq arguments. gpt-oss reasoning tokens count against Groq's free-tier limit
    (8k tokens/minute, input + max_tokens), so keep reasoning short."""
    if groq_model().startswith("openai/gpt-oss"):
        return {"reasoning_effort": "low"}
    return {}
