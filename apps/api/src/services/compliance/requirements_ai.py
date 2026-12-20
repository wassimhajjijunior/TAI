"""Extract a tender's real qualification requirements with an LLM and check them
against the company profile.

Only the excerpts most likely to hold requirements are sent, so a 150-page tender
fits in one Groq request on the free tier (8k tokens/minute).
"""

import json
import logging
import os
import unicodedata
from collections.abc import Mapping, Sequence
from dataclasses import dataclass

from ...core.env import load_local_env_if_present
from ...core.llm_config import groq_model, groq_model_kwargs
from ...core.retry import with_retry
from ..nlp.metadata import extract_json_object

logger = logging.getLogger(__name__)

CONTEXT_CHAR_BUDGET = 9_000
MAX_EXCERPT_CHARS = 1_500
MAX_REQUIREMENTS = 25
CATEGORIES = {"administrative", "technical", "financial", "experience", "legal", "other"}
STATUSES = {"met", "unmet", "unknown"}

REQUIREMENT_KEYWORDS: tuple[str, ...] = (
    "exige", "exigence", "obligatoire", "doit ", "doivent", "critere", "qualification",
    "eligib", "certificat", "certification", "attestation", "reference", "experience",
    "chiffre d'affaires", "caution", "garantie", "pieces", "dossier administratif",
    "dossier technique", "capacite", "personnel", "agrement", "registre", "fournir",
    "joindre", "iso ", "minimum", "au moins",
    "must", "shall", "required", "requirement", "mandatory", "eligibility", "turnover",
    "guarantee", "bond", "license", "licence", "registration", "staff", "at least",
    "submit", "evidence of", "proof of",
)

SYSTEM_PROMPT = """You are a senior bid manager. You read tender documents and decide whether a company can bid.

You receive excerpts of a tender, each tagged [E<number>], and the bidding company's profile.

Task:
1. List the requirements a bidder must satisfy to be eligible or to win: certifications, years of
   experience, similar references, financial capacity (turnover, guarantees), staff, legal or
   administrative documents to submit, technical capabilities.
2. Only list requirements that are written in the excerpts. Never invent one.
   Skip generic template clauses that do not fit the subject of this tender (for example spare
   parts in a services tender). List each requirement once: merge repeated clauses.
3. For each requirement, compare it with the company profile:
   - "met": the profile clearly satisfies it
   - "unmet": the profile clearly contradicts it (wrong country, missing certification it lists
     alternatives for, figures below the threshold)
   - "unknown": the profile does not say (typical for documents to submit)
4. Write "text" and "reason" in the language of the tender.

Answer with ONE JSON object and nothing else:
{"requirements": [{
  "text": "short requirement, in the tender's language",
  "category": "administrative|technical|financial|experience|legal|other",
  "clause": "article/section number as printed in the tender, or empty string",
  "excerpt": <number of the [E<number>] excerpt it comes from>,
  "mandatory": true if missing it eliminates the bid, else false,
  "status": "met|unmet|unknown",
  "reason": "one short sentence comparing the tender with the company profile"
}]}
List at most 25 requirements, the most important first."""


@dataclass(frozen=True)
class ExtractedRequirement:
    text: str
    category: str
    clause: str
    excerpt: int | None
    mandatory: bool
    status: str
    reason: str


def _normalize(text: str) -> str:
    decomposed = unicodedata.normalize("NFKD", text.lower())
    return "".join(ch for ch in decomposed if not unicodedata.combining(ch))


def _keyword_score(text: str) -> int:
    normalized = _normalize(text)
    return sum(normalized.count(keyword) for keyword in REQUIREMENT_KEYWORDS)


def select_requirement_excerpts(
    chunks: Sequence[Mapping[str, object]],
    char_budget: int = CONTEXT_CHAR_BUDGET,
) -> list[tuple[int, str]]:
    """Pick the chunks most likely to contain requirements, returned in document order."""
    candidates: list[tuple[int, int, str]] = []
    for index, chunk in enumerate(chunks):
        content = str(chunk.get("content") or "").strip()
        if not content:
            continue
        raw_position = chunk.get("position")
        position = raw_position if isinstance(raw_position, int) else index
        candidates.append((_keyword_score(content), position, content[:MAX_EXCERPT_CHARS]))

    candidates.sort(key=lambda item: item[0], reverse=True)
    selected: list[tuple[int, str]] = []
    used = 0
    for score, position, content in candidates:
        if score == 0 and selected:
            break
        if used + len(content) > char_budget:
            continue
        selected.append((position, content))
        used += len(content)
    selected.sort(key=lambda item: item[0])
    return selected


def _build_user_message(excerpts: list[tuple[int, str]], profile_text: str) -> str:
    excerpt_text = "\n\n".join(f"[E{position}]\n{content}" for position, content in excerpts)
    company = profile_text or "(The company profile is empty: mark every requirement as unknown.)"
    return f"TENDER EXCERPTS:\n{excerpt_text}\n\nCOMPANY PROFILE:\n{company}"


def _parse_requirements(raw: object, valid_excerpts: set[int]) -> list[ExtractedRequirement]:
    if not isinstance(raw, dict):
        return []
    items = raw.get("requirements")
    if not isinstance(items, list):
        return []

    parsed: list[ExtractedRequirement] = []
    seen: set[str] = set()
    for item in items[:MAX_REQUIREMENTS]:
        if not isinstance(item, dict):
            continue
        text = str(item.get("text") or "").strip()
        if not text or text.lower() in seen:
            continue
        seen.add(text.lower())

        category = str(item.get("category") or "other").strip().lower()
        status = str(item.get("status") or "unknown").strip().lower()
        excerpt_raw = item.get("excerpt")
        try:
            excerpt = int(str(excerpt_raw).lstrip("E")) if excerpt_raw is not None else None
        except ValueError:
            excerpt = None

        parsed.append(
            ExtractedRequirement(
                text=text,
                category=category if category in CATEGORIES else "other",
                clause=str(item.get("clause") or "").strip(),
                excerpt=excerpt if excerpt in valid_excerpts else None,
                mandatory=item.get("mandatory") is True,
                status=status if status in STATUSES else "unknown",
                reason=str(item.get("reason") or "").strip(),
            )
        )
    return parsed


def _invoke_llm(user_message: str) -> str:
    load_local_env_if_present()
    api_key = os.getenv("GROQ_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("GROQ_API_KEY is not set")

    from langchain_core.messages import HumanMessage, SystemMessage
    from langchain_groq import ChatGroq

    llm = ChatGroq(
        api_key=api_key,
        model=groq_model(),
        temperature=0.0,
        max_tokens=3500,
        **groq_model_kwargs(),
    )
    response = with_retry(
        lambda: llm.invoke([SystemMessage(content=SYSTEM_PROMPT), HumanMessage(content=user_message)]),
        what="Groq requirement extraction",
    )
    content = getattr(response, "content", "")
    return content if isinstance(content, str) else json.dumps(content)


def extract_requirements(
    chunks: Sequence[Mapping[str, object]],
    profile_text: str,
) -> list[ExtractedRequirement]:
    """Raises RuntimeError when the LLM is unavailable or returns nothing usable."""
    excerpts = select_requirement_excerpts(chunks)
    if not excerpts:
        return []
    raw_answer = _invoke_llm(_build_user_message(excerpts, profile_text))
    requirements = _parse_requirements(extract_json_object(raw_answer), {p for p, _ in excerpts})
    if not requirements:
        raise RuntimeError("The model returned no parsable requirements")
    logger.info("Extracted %d requirements from %d excerpts", len(requirements), len(excerpts))
    return requirements


def score_requirements(
    requirements: Sequence[ExtractedRequirement],
) -> tuple[float | None, str]:
    """Return (score 0-100 over the requirements we could check, recommendation).

    Mandatory requirements weigh double. Any unmet mandatory requirement means not eligible.
    Documents to submit stay "unknown" (a checklist for the bidder) and do not block a GO;
    an unknown mandatory capability (certification, turnover, ...) does.
    """
    checked = [r for r in requirements if r.status in {"met", "unmet"}]
    total_weight = sum(2 if r.mandatory else 1 for r in checked)
    met_weight = sum(2 if r.mandatory else 1 for r in checked if r.status == "met")
    score = round(met_weight * 100 / total_weight, 1) if total_weight else None

    if any(r.mandatory and r.status == "unmet" for r in requirements):
        return score, "not_eligible"
    unknown_capability = any(
        r.mandatory and r.status == "unknown" and r.category != "administrative" for r in requirements
    )
    if score is None or score < 70 or unknown_capability:
        return score, "review_required"
    return score, "eligible"
