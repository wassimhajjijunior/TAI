import json
import os
import re
from collections import Counter
from collections.abc import Mapping
from datetime import datetime
from importlib import import_module

from ...core.env import load_local_env_if_present
from ...core.llm_config import groq_model, groq_model_kwargs
from ...core.retry import with_retry
from .constants import (
  BUDGET_CONTEXT_KEYWORDS,
  CATEGORY_OPENING_CHUNKS,
  FRENCH_MONTHS,
  METADATA_TOP_CHUNKS,
  TASK_KEYWORDS,
)
from .models import Candidate, TextChunk
from .text_utils import normalize_for_matching, normalize_with_offsets, quote_around

PLACEHOLDER_METADATA_VALUES = {
  "",
  "unknown",
  "n/a",
  "na",
  "none",
  "null",
  "not available",
  "non disponible",
  "-",
}

DEADLINE_CONTEXT_KEYWORDS = {
  "date limite",
  "date limite de remise",
  "date de remise",
  "date de reception",
  "reception des offres",
  "soumission",
  "remise des offres",
  "closing date",
  "deadline",
  "ouverture des offres",
}

DEADLINE_NEGATIVE_KEYWORDS = {
  "decret",
  "article",
  "regissant",
  "marches publics",
  "loi",
}


def _groq_api_key() -> str:
  load_local_env_if_present()
  return os.getenv("GROQ_API_KEY", "").strip()


def _groq_metadata_model() -> str:
  configured = os.getenv("LANGCHAIN_GROQ_METADATA_MODEL", "").strip()
  if configured:
    return configured
  return groq_model()


def _message_content_to_text(raw_content: object) -> str:
  if isinstance(raw_content, str):
    return raw_content
  if isinstance(raw_content, list):
    parts: list[str] = []
    for item in raw_content:
      if isinstance(item, str):
        parts.append(item)
      elif isinstance(item, dict):
        text = item.get("text")
        if isinstance(text, str):
          parts.append(text)
    return "\n".join(parts)
  return str(raw_content)


def _invoke_groq_json(system_prompt: str, payload: Mapping[str, object], max_tokens: int = 1500) -> dict[str, object] | None:
  api_key = _groq_api_key()
  if not api_key:
    return None

  try:
    langchain_groq_module = import_module("langchain_groq")
    ChatGroq = getattr(langchain_groq_module, "ChatGroq")
    langchain_messages_module = import_module("langchain_core.messages")
    SystemMessage = getattr(langchain_messages_module, "SystemMessage")
    HumanMessage = getattr(langchain_messages_module, "HumanMessage")

    llm = ChatGroq(
      api_key=api_key,
      model=_groq_metadata_model(),
      temperature=0.0,
      max_tokens=max_tokens,
      **groq_model_kwargs(),
    )
    response = with_retry(
      lambda: llm.invoke([
        SystemMessage(content=system_prompt),
        HumanMessage(content=json.dumps(dict(payload), ensure_ascii=False)),
      ]),
      what="Groq metadata extraction",
      attempts=3,
    )
    content = _message_content_to_text(getattr(response, "content", ""))
    return extract_json_object(content)
  except Exception:
    return None


def score_chunk_for_task(chunk: TextChunk, task_name: str) -> int:
  normalized = normalize_for_matching(chunk.text)
  keywords = TASK_KEYWORDS.get(task_name, [])
  score = 0
  for keyword in keywords:
    if keyword in normalized:
      score += 2
  if task_name == "deadline" and re.search(r"\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b", normalized):
    score += 1
  if task_name == "budget" and re.search(r"\b\d[\d\s.,]*(?:€|eur|usd|mad|dzd|xof|xaf|tnd|dt|cad|chf|gbp|da|dh)\b", normalized):
    score += 1
  return score


def select_relevant_chunks(chunks: list[TextChunk], task_name: str, top_n: int) -> list[TextChunk]:
  scored = [(chunk, score_chunk_for_task(chunk, task_name)) for chunk in chunks]
  scored.sort(key=lambda item: (item[1], -item[0].index), reverse=True)
  selected = [item[0] for item in scored[:top_n] if item[1] > 0]
  if selected:
    return selected
  return chunks[:top_n]


def parse_date_to_iso(raw_date: str) -> str | None:
  cleaned = normalize_for_matching(raw_date)
  iso_match = re.match(r"^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$", cleaned)
  if iso_match:
    try:
      return datetime(int(iso_match.group(1)), int(iso_match.group(2)), int(iso_match.group(3))).date().isoformat()
    except Exception:
      return None

  dmy_match = re.match(r"^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$", cleaned)
  if dmy_match:
    year = int(dmy_match.group(3))
    if year < 100:
      year += 2000
    try:
      return datetime(year, int(dmy_match.group(2)), int(dmy_match.group(1))).date().isoformat()
    except Exception:
      return None

  month_match = re.match(r"^(\d{1,2})(?:er)?\s+([a-zA-Zéèêëàâîïôöùûüç]+)\s+(\d{4})$", cleaned)
  if month_match:
    month = FRENCH_MONTHS.get(month_match.group(2))
    if month is None:
      return None
    try:
      return datetime(int(month_match.group(3)), month, int(month_match.group(1))).date().isoformat()
    except Exception:
      return None
  return None


def extract_deadline_candidates(chunks: list[TextChunk]) -> list[Candidate]:
  pattern = re.compile(
    r"(\d{4}[/-]\d{1,2}[/-]\d{1,2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}(?:er)?\s+[a-zA-Zéèêëàâîïôöùûüç]+\s+\d{4})",
    re.IGNORECASE,
  )
  candidates: list[Candidate] = []
  for chunk in chunks:
    normalized, offsets = normalize_with_offsets(chunk.text)
    for match in pattern.finditer(normalized):
      parsed = parse_date_to_iso(match.group(1))
      if not parsed:
        continue
      left = normalized[max(0, match.start() - 120):match.start()]
      score = 0.6
      if any(keyword in left for keyword in TASK_KEYWORDS["deadline"]):
        score = 0.88
      candidates.append(
        Candidate(
          value=parsed,
          score=score,
          evidence_text=quote_around(chunk.text, offsets, match.start(), match.end()),
          source_chunk_index=chunk.index,
          metadata_source="rules",
        )
      )
  return candidates


def normalize_amount(amount_token: str) -> str:
  compact = re.sub(r"\s+", "", amount_token)
  if "," in compact and "." in compact:
    return compact.replace(".", "").replace(",", ".")
  if "," in compact:
    return compact.replace(",", ".")
  return compact


def normalize_currency_unit(currency_token: str) -> str:
  normalized = normalize_for_matching(currency_token)
  normalized = normalized.replace("d.t", "dt")
  compact = re.sub(r"[^a-z0-9]+", "", normalized)

  if compact in {"dt", "tnd"}:
    return "DT"
  if compact == "mdt":
    return "DT"
  if "dinar" in normalized and "tunis" in normalized:
    return "DT"
  if normalized in {"dinar", "dinars"}:
    return "DT"

  currency_map = {
    "€": "EUR",
    "eur": "EUR",
    "euro": "EUR",
    "euros": "EUR",
    "$": "USD",
    "usd": "USD",
    "mad": "MAD",
    "dh": "MAD",
    "dzd": "DZD",
    "da": "DZD",
    "tnd": "DT",
    "dt": "DT",
    "xof": "XOF",
    "xaf": "XAF",
    "cad": "CAD",
    "chf": "CHF",
    "gbp": "GBP",
    "dirham": "MAD",
    "dirhams": "MAD",
  }
  return currency_map.get(normalized, currency_token.upper())


def parse_budget_value(raw_value: str) -> tuple[str, str] | None:
  normalized = normalize_for_matching(raw_value)
  normalized = normalized.replace("d.t", "dt")

  tunisia_keyword_pattern = re.compile(
    r"\b(?:dinar(?:s)?\s+tunis(?:ien|iens|ienne|iennes)|dinars?|dt|tnd|mdt)\b",
    re.IGNORECASE,
  )
  tunisian_keyword_match = tunisia_keyword_pattern.search(normalized)
  if tunisian_keyword_match:
    before = normalized[:tunisian_keyword_match.start()]
    after = normalized[tunisian_keyword_match.end():]
    amount_pattern = re.compile(r"\d{1,3}(?:[\s.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?")
    before_matches = list(amount_pattern.finditer(before))
    amount_match = amount_pattern.search(after) or (before_matches[-1] if before_matches else None)
    if amount_match:
      amount_raw = normalize_amount(amount_match.group(0))
      factor = 1
      if re.sub(r"[^a-z0-9]+", "", tunisian_keyword_match.group(0).lower()) == "mdt":
        factor = 1_000_000
      try:
        numeric = float(amount_raw) * factor
        amount_normalized = str(int(numeric)) if numeric.is_integer() else f"{numeric:.2f}"
      except Exception:
        amount_normalized = amount_raw
      return amount_normalized, "DT"

  amount_token = r"(?P<amount>\d+(?:[.,]\d{1,2})?|\d{1,3}(?:[\s.,]\d{3})+(?:[.,]\d{1,2})?)"
  multiplier_token = r"(?P<mult>k|m|mn|mille|million|millions|md|milliard|milliards)?"
  currency_token = (
    r"(?P<cur>€|eur|euro|euros|usd|\$|mad|dzd|xof|xaf|tnd|dt|cad|chf|gbp|"
    r"da|dh|dirham|dirhams|dinar|dinars|dinar[s]?\s+tunis(?:ien|iens)?|"
    r"d\s*\.?\s*t|mdt)"
  )

  patterns = [
    re.compile(rf"{amount_token}\s*{multiplier_token}\s*(?:de\s+)?{currency_token}", re.IGNORECASE),
    re.compile(rf"{currency_token}\s*{amount_token}\s*{multiplier_token}", re.IGNORECASE),
    re.compile(
      rf"(?P<prefix>budget|montant|enveloppe|prix|valeur|co[uû]t)[^\d\n]{{0,30}}"
      rf"(?P<cur>dinar[s]?\s+tunis(?:ien|iens)?|dinar|dinars|dt|tnd|mdt)\s*[:\-]?\s*"
      rf"(?P<amount>\d{{1,3}}(?:[\s.,]\d{{3}})+(?:[.,]\d{{1,2}})?|\d+(?:[.,]\d{{1,2}})?)"
      rf"\s*(?P<mult>k|m|mn|mille|million|millions|md|milliard|milliards)?",
      re.IGNORECASE,
    ),
  ]

  for pattern in patterns:
    match = pattern.search(normalized)
    if not match:
      continue

    amount = normalize_amount(match.group("amount"))
    multiplier = (match.group("mult") or "").lower()
    factor = 1
    if multiplier in {"k", "mille"}:
      factor = 1000
    elif multiplier in {"m", "mn", "million", "millions"}:
      factor = 1_000_000
    elif multiplier in {"md", "milliard", "milliards"}:
      factor = 1_000_000_000

    try:
      numeric = float(amount) * factor
      currency_token_raw = str(match.group("cur"))
      if re.sub(r"[^a-z0-9]+", "", normalize_for_matching(currency_token_raw)) == "mdt" and factor == 1:
        numeric *= 1_000_000
      amount_normalized = str(int(numeric)) if numeric.is_integer() else f"{numeric:.2f}"
    except Exception:
      amount_normalized = amount

    currency = normalize_currency_unit(match.group("cur"))
    return amount_normalized, currency

  return None


def normalize_budget_value(value: str) -> str:
  parsed = parse_budget_value(value)
  if parsed is None:
    return ""
  amount, currency = parsed
  return f"{amount} {currency}"


def has_budget_unit(value: str) -> bool:
  normalized = normalize_for_matching(value)
  return bool(
    re.search(r"\b(?:eur|usd|mad|dzd|dt|xof|xaf|cad|chf|gbp)\b", normalized)
    or "€" in value
    or "$" in value
  )


def _looks_like_year(amount_token: str, multiplier: str | None) -> bool:
  return not multiplier and re.fullmatch(r"(?:19|20)\d{2}", amount_token.strip()) is not None


def extract_budget_candidates(chunks: list[TextChunk]) -> list[Candidate]:
  """Amounts with a currency, kept only when a budget word announces them.

  Most tenders publish no budget; returning nothing is the right answer then. Without the gate,
  the bid security or a year next to a currency ("2021 ... en DT") was reported as the budget.
  """
  amount_token = r"(?P<amount>\d{1,3}(?:[\s.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)"
  multiplier_token = r"(?P<mult>k|m|mn|mille|million|millions|md|milliard|milliards)?"
  currency_token = (
    r"(?P<cur>€|eur|euro|euros|usd|\$|mad|dzd|xof|xaf|tnd|dt|cad|chf|gbp|"
    r"da|dh|dirham|dirhams|dinar|dinars|dinar[s]?\s+tunis(?:ien|iens)?|"
    r"d\s*\.?\s*t|mdt)(?![a-z])"
  )
  patterns = [
    re.compile(rf"{amount_token}\s*{multiplier_token}\s*(?:de\s+)?{currency_token}", re.IGNORECASE),
    re.compile(rf"{currency_token}\s*{amount_token}\s*{multiplier_token}", re.IGNORECASE),
  ]

  candidates: list[Candidate] = []
  contexts: list[tuple[int, str]] = []
  for index, chunk in enumerate(chunks):
    contexts.append((chunk.index, chunk.text))
    if index + 1 < len(chunks):
      contexts.append((chunk.index, f"{chunk.text} {chunks[index + 1].text}"))

  for source_chunk_index, context_text in contexts:
    normalized, offsets = normalize_with_offsets(context_text)
    for pattern in patterns:
      for match in pattern.finditer(normalized):
        if _looks_like_year(match.group("amount"), match.group("mult")):
          continue
        left = normalized[max(0, match.start() - 160):match.start()]
        if not any(keyword in left for keyword in BUDGET_CONTEXT_KEYWORDS):
          continue
        parsed = parse_budget_value(match.group(0))
        if parsed is None:
          continue
        amount_normalized, currency = parsed
        candidates.append(
          Candidate(
            value=f"{amount_normalized} {currency}",
            score=0.9,
            evidence_text=quote_around(context_text, offsets, match.start(), match.end()),
            source_chunk_index=source_chunk_index,
            metadata_source="rules",
          )
        )
  return candidates


# "francais" is deliberately absent: it names the language, and every French tender used to come out as France.
COUNTRY_PATTERNS: dict[str, list[str]] = {
  "france": [r"\bfrance\b", r"\brepublique francaise\b"],
  "algeria": [r"\balgerie\b", r"\balgeria\b"],
  "morocco": [r"\bmaroc\b", r"\bmorocco\b"],
  "tunisia": [r"\btunisie\b", r"\btunisia\b"],
  "senegal": [r"\bsenegal\b"],
  "canada": [r"\bcanada\b", r"\bquebec\b"],
  "ivory_coast": [r"\bcote d ivoire\b"],
  "cameroon": [r"\bcameroun\b", r"\bcameroon\b"],
}

COUNTRY_LABEL = re.compile(r"\b(?:pays|country)(?:\s+(?:de\s+)?(?:realisation|execution|destination))?\s*[:\-]\s*")

CATEGORY_KEYWORDS: dict[str, list[str]] = {
  "travel": ["voyage", "billet", "billetterie", "travel", "airline", "compagnie aerienne", "hotel", "hebergement"],
  "construction": ["construction", "batiment", "travaux", "chantier", "genie civil"],
  "it_services": ["informatique", "logiciel", "software", "cloud", "reseau", "cyber"],
  "consulting": ["conseil", "consulting", "audit", "assistance technique"],
  "logistics": ["transport", "logistique", "livraison", "fret"],
  "health": ["sante", "hospital", "medical", "medicament"],
  # "formation" is left out: tenders of every kind ask for staff training.
  "education": ["education", "enseignement", "scolaire", "school", "universite"],
}


def _country_mentions(normalized: str) -> list[tuple[str, int, int]]:
  mentions: list[tuple[str, int, int]] = []
  for country, patterns in COUNTRY_PATTERNS.items():
    for pattern in patterns:
      mentions.extend((country, match.start(), match.end()) for match in re.finditer(pattern, normalized))
  return sorted(mentions, key=lambda mention: mention[1])


def extract_country_candidates(chunks: list[TextChunk]) -> list[Candidate]:
  """One candidate per country named in the chunks.

  A country written after a "Pays :" / "Country:" label is the tender's country. Otherwise the
  score grows with the country's share of all country mentions.
  """
  counts: Counter[str] = Counter()
  first_quote: dict[str, tuple[str, int]] = {}
  labeled_quote: dict[str, tuple[str, int]] = {}

  for chunk in chunks:
    normalized, offsets = normalize_with_offsets(chunk.text)
    mentions = _country_mentions(normalized)
    for country, start, end in mentions:
      counts[country] += 1
      if country not in first_quote:
        first_quote[country] = (quote_around(chunk.text, offsets, start, end), chunk.index)
    for label in COUNTRY_LABEL.finditer(normalized):
      for country, start, end in mentions:
        if 0 <= start - label.end() <= 4 and country not in labeled_quote:
          labeled_quote[country] = (quote_around(chunk.text, offsets, label.start(), end), chunk.index)

  total = sum(counts.values())
  candidates: list[Candidate] = []
  for country, count in counts.items():
    if country in labeled_quote:
      score = 0.95
      evidence_text, source_chunk_index = labeled_quote[country]
    else:
      score = round(0.55 + 0.35 * count / total, 4)
      evidence_text, source_chunk_index = first_quote[country]
    candidates.append(
      Candidate(
        value=country,
        score=score,
        evidence_text=evidence_text,
        source_chunk_index=source_chunk_index,
        metadata_source="rules",
      )
    )
  return candidates


def _category_hits(normalized: str) -> Counter[str]:
  hits: Counter[str] = Counter()
  for category, keywords in CATEGORY_KEYWORDS.items():
    count = sum(normalized.count(keyword) for keyword in keywords)
    if count:
      hits[category] = count
  return hits


def category_from_text(text: str) -> tuple[str, float]:
  hits = _category_hits(normalize_for_matching(text))
  if not hits:
    return "general", 0.55
  category, count = hits.most_common(1)[0]
  return category, min(0.95, 0.6 + (count * 0.1))


def _category_candidate(chunks: list[TextChunk], category: str, score: float) -> Candidate:
  keywords = CATEGORY_KEYWORDS[category]
  for chunk in chunks:
    normalized, offsets = normalize_with_offsets(chunk.text)
    positions = [(normalized.find(keyword), keyword) for keyword in keywords if keyword in normalized]
    if positions:
      start, keyword = min(positions)
      return Candidate(
        value=category,
        score=score,
        evidence_text=quote_around(chunk.text, offsets, start, start + len(keyword)),
        source_chunk_index=chunk.index,
        metadata_source="rules",
      )
  return Candidate(value=category, score=score, evidence_text="", source_chunk_index=chunks[0].index, metadata_source="rules")


def extract_category_candidates(chunks: list[TextChunk]) -> list[Candidate]:
  """The category named on the opening pages; failing that, a clear majority over the whole tender."""
  if not chunks:
    return []
  opening = chunks[:CATEGORY_OPENING_CHUNKS]
  opening_hits = _category_hits(normalize_for_matching(" ".join(chunk.text for chunk in opening)))
  if opening_hits:
    category, _ = opening_hits.most_common(1)[0]
    return [_category_candidate(opening, category, 0.85)]

  document_hits: Counter[str] = Counter()
  for chunk in chunks:
    document_hits.update(_category_hits(normalize_for_matching(chunk.text)))
  if not document_hits:
    return []
  ranked = document_hits.most_common(2)
  category, count = ranked[0]
  runner_up = ranked[1][1] if len(ranked) > 1 else 0
  if count < 3 or count < 2 * runner_up:
    return []
  return [_category_candidate(chunks, category, 0.65)]


def _best_candidate_item(candidates: list[Candidate], fallback_value: str | None = None) -> dict[str, object]:
  if not candidates:
    return metadata_item(fallback_value, 0.0, "", None, "rules_fallback")
  best = max(candidates, key=lambda candidate: candidate.score)
  return metadata_item(best.value, best.score, best.evidence_text, best.source_chunk_index, best.metadata_source)


def dedupe_candidates(candidates: list[Candidate]) -> list[Candidate]:
  seen: set[str] = set()
  ordered: list[Candidate] = []
  for candidate in sorted(candidates, key=lambda item: item.score, reverse=True):
    key = candidate.value
    if key in seen:
      continue
    seen.add(key)
    ordered.append(candidate)
  return ordered


def is_ambiguous(candidates: list[Candidate]) -> bool:
  if len(candidates) < 2:
    return False
  sorted_candidates = sorted(candidates, key=lambda item: item.score, reverse=True)
  return abs(sorted_candidates[0].score - sorted_candidates[1].score) <= 0.06


def extract_json_object(raw_text: str) -> dict[str, object] | None:
  stripped = raw_text.strip()
  if stripped.startswith("```"):
    stripped = stripped.replace("```json", "").replace("```", "").strip()
  try:
    parsed = json.loads(stripped)
    if isinstance(parsed, dict):
      return parsed
  except Exception:
    pass
  match = re.search(r"\{.*\}", stripped, re.DOTALL)
  if not match:
    return None
  try:
    parsed = json.loads(match.group(0))
    return parsed if isinstance(parsed, dict) else None
  except Exception:
    return None


def resolve_with_groq(task_name: str, relevant_chunks: list[TextChunk], candidates: list[Candidate]) -> Candidate | None:
  if not _groq_api_key():
    return None

  payload: dict[str, object] = {
    "task": task_name,
    "candidate_values": [candidate.value for candidate in candidates],
    "chunks": [{"index": chunk.index, "text": chunk.text[:800]} for chunk in relevant_chunks],
    "rules": "Choose the best value by contextual evidence. Return strict JSON with keys value, confidence, evidence_text, source_chunk_index.",
  }

  parsed = _invoke_groq_json(
    "You return only JSON. No markdown. No explanation.",
    payload,
    max_tokens=1500,
  )
  if not parsed:
    return None

  value = str(parsed.get("value", "")).strip()
  if not value:
    return None
  confidence_raw = parsed.get("confidence", 0.75)
  confidence = float(confidence_raw) if isinstance(confidence_raw, (int, float, str)) else 0.75
  evidence_text = str(parsed.get("evidence_text", "")).strip() or relevant_chunks[0].text[:500]
  source_chunk_raw = parsed.get("source_chunk_index", relevant_chunks[0].index)
  source_chunk_index = int(source_chunk_raw) if isinstance(source_chunk_raw, (int, float, str)) else relevant_chunks[0].index

  if task_name == "deadline":
    parsed_date = parse_date_to_iso(value)
    value = parsed_date if parsed_date else value
  if task_name == "budget":
    value = normalize_budget_value(value)

  return Candidate(
    value=value,
    score=max(0.0, min(1.0, confidence)),
    evidence_text=evidence_text[:500],
    source_chunk_index=source_chunk_index,
    metadata_source="groq_llm",
  )


def metadata_item(value: str | None, confidence: float, evidence_text: str, source_chunk_index: int | None, metadata_source: str) -> dict[str, object]:
  return {
    "value": value,
    "confidence": round(max(0.0, min(1.0, confidence)), 4),
    "evidence_text": evidence_text,
    "source_chunk_index": source_chunk_index,
    "metadata_source": metadata_source,
  }


def resolve_task(task_name: str, relevant_chunks: list[TextChunk], all_chunks: list[TextChunk]) -> dict[str, object]:
  extractor_map = {
    "deadline": extract_deadline_candidates,
    "budget": extract_budget_candidates,
  }
  extractor = extractor_map[task_name]
  candidates = dedupe_candidates(extractor(relevant_chunks))

  if not candidates:
    fallback_candidates = dedupe_candidates(extractor(all_chunks))
    if not fallback_candidates:
      return metadata_item(None, 0.0, "", None, "rules_fallback")
    best_fallback = fallback_candidates[0]
    if task_name == "budget":
      fallback_value = normalize_budget_value(best_fallback.value)
      if not fallback_value:
        return metadata_item(None, 0.0, "", None, "rules_fallback")
      return metadata_item(
        fallback_value,
        best_fallback.score,
        best_fallback.evidence_text,
        best_fallback.source_chunk_index,
        "rules_fallback",
      )
    return metadata_item(
      best_fallback.value,
      best_fallback.score,
      best_fallback.evidence_text,
      best_fallback.source_chunk_index,
      "rules_fallback",
    )

  if is_ambiguous(candidates):
    llm_choice = resolve_with_groq(task_name, relevant_chunks, candidates)
    if llm_choice is not None:
      if task_name == "budget":
        llm_value = normalize_budget_value(llm_choice.value)
        if llm_value:
          return metadata_item(
            llm_value,
            llm_choice.score,
            llm_choice.evidence_text,
            llm_choice.source_chunk_index,
            llm_choice.metadata_source,
          )
      else:
        return metadata_item(
          llm_choice.value,
          llm_choice.score,
          llm_choice.evidence_text,
          llm_choice.source_chunk_index,
          llm_choice.metadata_source,
        )

  if task_name == "budget":
    budget_candidates = [candidate for candidate in candidates if has_budget_unit(candidate.value)]
    if budget_candidates:
      best_budget = budget_candidates[0]
      best_budget_value = normalize_budget_value(best_budget.value)
      if best_budget_value:
        return metadata_item(
          best_budget_value,
          best_budget.score,
          best_budget.evidence_text,
          best_budget.source_chunk_index,
          best_budget.metadata_source,
        )

    fallback_budget_candidates = dedupe_candidates(extract_budget_candidates(all_chunks))
    if fallback_budget_candidates:
      fallback_budget = fallback_budget_candidates[0]
      fallback_budget_value = normalize_budget_value(fallback_budget.value)
      if fallback_budget_value:
        return metadata_item(
          fallback_budget_value,
          fallback_budget.score,
          fallback_budget.evidence_text,
          fallback_budget.source_chunk_index,
          "rules_fallback",
        )
    return metadata_item(None, 0.0, "", None, "rules_fallback")

  best = candidates[0]
  return metadata_item(best.value, best.score, best.evidence_text, best.source_chunk_index, best.metadata_source)


def build_metadata(chunks: list[TextChunk], language: str, confidence: float) -> dict[str, object]:
  deadline_chunks = select_relevant_chunks(chunks, "deadline", METADATA_TOP_CHUNKS)
  budget_chunks = select_relevant_chunks(chunks, "budget", METADATA_TOP_CHUNKS)

  return {
    "language": {
      "value": language,
      "confidence": round(confidence, 4),
      "metadata_source": "langdetect",
    },
    "deadline": resolve_task("deadline", deadline_chunks, chunks),
    "budget": resolve_task("budget", budget_chunks, chunks),
    # Country and category need the whole document (label, opening pages, share of mentions), so they
    # skip the top-chunk selection and the LLM tie-break that resolve_task applies.
    "country": _best_candidate_item(extract_country_candidates(chunks)),
    "category": _best_candidate_item(extract_category_candidates(chunks), fallback_value="general"),
  }


def _is_placeholder_value(value: str) -> bool:
  normalized = normalize_for_matching(value)
  normalized = re.sub(r"\s+", " ", normalized).strip()
  return normalized in PLACEHOLDER_METADATA_VALUES


def _sanitize_chunk_metadata(metadata: dict[str, object], chunk: TextChunk) -> dict[str, object]:
  sanitized: dict[str, object] = {}
  normalized_chunk_text = normalize_for_matching(chunk.text)

  deadline_raw = metadata.get("deadline")
  if isinstance(deadline_raw, str):
    deadline_text = deadline_raw.strip()
    if deadline_text and not _is_placeholder_value(deadline_text):
      has_deadline_context = any(
        keyword in normalized_chunk_text
        for keyword in DEADLINE_CONTEXT_KEYWORDS
      )
      has_negative_context = any(
        keyword in normalized_chunk_text
        for keyword in DEADLINE_NEGATIVE_KEYWORDS
      )
      if not has_deadline_context or has_negative_context:
        parsed_deadline = None
      else:
        parsed_deadline = parse_date_to_iso(deadline_text)
      if parsed_deadline:
        sanitized["deadline"] = parsed_deadline

  budget_raw = metadata.get("budget")
  if isinstance(budget_raw, str):
    budget_text = budget_raw.strip()
    if budget_text and not _is_placeholder_value(budget_text):
      budget_value = normalize_budget_value(budget_text)
      if budget_value:
        sanitized["budget"] = budget_value

  country_candidates = dedupe_candidates(extract_country_candidates([chunk]))
  if country_candidates:
    country = country_candidates[0].value.strip()
    if country and not _is_placeholder_value(country):
      sanitized["country"] = country

  category, _ = category_from_text(chunk.text)
  if category != "general":
    sanitized["category"] = category

  return sanitized


def extract_chunk_metadata_with_rules(chunk: TextChunk) -> dict[str, object]:
  metadata: dict[str, object] = {}

  deadline_candidates = dedupe_candidates(extract_deadline_candidates([chunk]))
  if deadline_candidates:
    raw_deadline = deadline_candidates[0].value
    parsed_deadline = parse_date_to_iso(raw_deadline)
    deadline = parsed_deadline if parsed_deadline else raw_deadline
    if deadline:
      metadata["deadline"] = deadline

  budget_candidates = dedupe_candidates(extract_budget_candidates([chunk]))
  for candidate in budget_candidates:
    budget_value = normalize_budget_value(candidate.value)
    if budget_value:
      metadata["budget"] = budget_value
      break

  country_candidates = dedupe_candidates(extract_country_candidates([chunk]))
  if country_candidates:
    country = country_candidates[0].value.strip()
    if country:
      metadata["country"] = country

  category, _ = category_from_text(chunk.text)
  if category != "general":
    metadata["category"] = category

  return metadata


def extract_chunk_metadata(chunk: TextChunk) -> dict[str, object]:
  return _sanitize_chunk_metadata(extract_chunk_metadata_with_rules(chunk), chunk)


def build_chunk_metadata(chunks: list[TextChunk]) -> list[dict[str, object]]:
  chunk_metadata: list[dict[str, object]] = []
  for chunk in chunks:
    metadata = extract_chunk_metadata(chunk)
    chunk_metadata.append(metadata)
  return chunk_metadata


def build_chunk_metadata_for_texts(chunk_texts: list[str]) -> list[dict[str, object]]:
  chunks = [
    TextChunk(index=index, text=text)
    for index, text in enumerate(chunk_texts)
  ]
  return build_chunk_metadata(chunks)
