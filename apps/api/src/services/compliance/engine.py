import logging
import os
import re
from typing import Any

from ...core import document_repository
from ...core.company_profile import format_company_profile
from ...core.pipeline_events import EVENT_COMPLIANCE_COMPLETED, build_event
from ...core.rabbitmq import publish_event
from .requirements_ai import (
  ExtractedRequirement,
  extract_requirements,
  score_requirements,
)

logger = logging.getLogger(__name__)

DEFAULT_TENANT_ID = "00000000-0000-0000-0000-000000000001"
STATUS_TO_MET: dict[str, bool | None] = {"met": True, "unmet": False, "unknown": None}


def _extract_entities(full_text: str) -> dict[str, str | None]:
  text = full_text
  reference = re.search(r"\b(?:AO|A0)[-\s:]?\d{4}[-\s:]?\d+\b", text, re.IGNORECASE)
  deadline = re.search(r"\b\d{1,2}\s+[A-Za-zéèêëàâîïôöùûüç]+\s+\d{4}\b|\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b", text)
  budget = re.search(r"\b\d[\d\s.,]*(?:MAD|DZD|EUR|USD|DT|€|\$)\b", text, re.IGNORECASE)
  organization = re.search(r"(?:Ministry|Minist[eè]re|Office|Agence)[^\n,.]{0,120}", text, re.IGNORECASE)
  location = re.search(r"(?:Location|Lieu|Ville)\s*[:\-]\s*([^\n]+)", text, re.IGNORECASE)
  duration = re.search(r"\b\d+\s*(?:months|mois|ans|years)\b", text, re.IGNORECASE)
  category = re.search(r"(?:Category|Cat[eé]gorie)\s*[:\-]\s*([^\n]+)", text, re.IGNORECASE)
  contact = re.search(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|\+?\d[\d\-\s]{7,}", text)

  return {
    "reference": reference.group(0).strip() if reference else None,
    "deadline": deadline.group(0).strip() if deadline else None,
    "budget": budget.group(0).strip() if budget else None,
    "organization": organization.group(0).strip() if organization else None,
    "location": location.group(1).strip() if location else None,
    "duration": duration.group(0).strip() if duration else None,
    "category": category.group(1).strip() if category else None,
    "contact": contact.group(0).strip() if contact else None,
  }


def _requirement_row(requirement: ExtractedRequirement) -> dict[str, object]:
  source = requirement.clause or (f"Excerpt {requirement.excerpt}" if requirement.excerpt is not None else "")
  return {
    "requirement_text": requirement.text,
    "requirement_code": source or None,
    "category": requirement.category,
    "weight": 2.0 if requirement.mandatory else 1.0,
    "met": STATUS_TO_MET[requirement.status],
    "confidence": None,
    "actual_value": requirement.reason or None,
  }


def _report_item(requirement: ExtractedRequirement) -> dict[str, object]:
  return {
    "requirement": requirement.text,
    "category": requirement.category,
    "clause": requirement.clause,
    "excerpt": requirement.excerpt,
    "mandatory": requirement.mandatory,
    "status": requirement.status,
    "reason": requirement.reason,
  }


def evaluate_and_store(
  document_id: str,
  tenant_id: str,
  event_id: str = "",
) -> tuple[float | None, str, dict[str, Any]]:
  """Extract the tender's requirements, check them against the company profile, and store both.

  Used by the pipeline worker and by the on-demand "re-run check" API endpoint. When the LLM
  is unavailable the report says so and the pipeline continues, so the user can re-run later.
  """
  chunks = document_repository.list_document_chunks(document_id)
  full_text = "\n\n".join(str(chunk.get("content", "")) for chunk in chunks if str(chunk.get("content", "")).strip())

  profile_row = document_repository.get_company_profile(tenant_id)
  profile = profile_row["profile"] if profile_row else {}
  profile_text = format_company_profile(profile)

  entities = _extract_entities(full_text)
  warnings: list[str] = []
  if not profile_text:
    warnings.append("Your company profile is empty: fill it in, then re-run the check to get a GO / NO-GO.")

  try:
    requirements = extract_requirements(chunks, profile_text)
  except Exception as error:
    logger.exception("Requirement extraction failed for document_id=%s", document_id)
    requirements = []
    warnings.append(f"AI requirement extraction is unavailable right now ({type(error).__name__}). Re-run the check later.")

  score, recommendation = score_requirements(requirements)
  if not requirements:
    recommendation = "review_required"

  report: dict[str, Any] = {
    "eligibility_score": score,
    "recommendation": recommendation,
    "requirements_met": [_report_item(r) for r in requirements if r.status == "met"],
    "requirements_not_met": [_report_item(r) for r in requirements if r.status == "unmet"],
    "requirements_to_confirm": [_report_item(r) for r in requirements if r.status == "unknown"],
    "warnings": warnings,
    "entities": entities,
    "method": "llm",
  }

  document_repository.replace_requirements(document_id, [_requirement_row(r) for r in requirements])
  _ = document_repository.upsert_compliance_report(
    document_id=document_id,
    eligibility_score=score,
    recommendation=recommendation,
    report={
      **report,
      "event_id": event_id if event_id else None,
      "company_profile_snapshot": profile,
    },
  )

  return score, recommendation, report


def rescore_from_stored_requirements(document_id: str) -> None:
  """Recompute score and recommendation after the user overrides a requirement status."""
  report_row = document_repository.get_compliance_report(document_id)
  if report_row is None:
    return
  rows = document_repository.list_requirements(document_id)
  met_to_status = {True: "met", False: "unmet"}
  requirements = [
    ExtractedRequirement(
      text=str(row.get("requirement_text") or ""),
      category=str(row.get("category") or "other"),
      clause=str(row.get("requirement_code") or ""),
      excerpt=None,
      mandatory=isinstance(row.get("weight"), (int, float)) and float(row["weight"]) >= 2,
      status=met_to_status.get(row.get("met"), "unknown"),
      reason=str(row.get("actual_value") or ""),
    )
    for row in rows
  ]
  score, recommendation = score_requirements(requirements)
  if not requirements:
    recommendation = "review_required"
  stored_report = report_row["report"] if isinstance(report_row["report"], dict) else {}
  _ = document_repository.upsert_compliance_report(
    document_id=document_id,
    eligibility_score=score,
    recommendation=recommendation,
    report={**stored_report, "eligibility_score": score, "recommendation": recommendation, "user_reviewed": True},
  )


def process_embedding_complete(event_payload: dict[str, Any]) -> None:
  event_id = str(event_payload.get("event_id", ""))
  payload = event_payload.get("payload", event_payload)
  document_id = str(payload.get("document_id", ""))
  tenant_id = str(payload.get("tenant_id", DEFAULT_TENANT_ID))

  if not document_id:
    raise RuntimeError("embedding_complete event missing document_id")

  document = document_repository.get_document(document_id, tenant_id)
  if document is None:
    return

  if document.status == "compliance_completed":
    return

  if not document_repository.update_document_status_if_current(
    document_id,
    tenant_id,
    "embedding_complete",
    "compliance_processing",
  ):
    latest = document_repository.get_document(document_id, tenant_id)
    if latest is None or latest.status in {"compliance_completed", "compliance_processing"}:
      return
    _ = document_repository.update_document_status(document_id, tenant_id, "compliance_processing")

  try:
    eligibility_score, recommendation, report = evaluate_and_store(document_id, tenant_id, event_id)
  except Exception:
    _ = document_repository.update_document_status(document_id, tenant_id, "compliance_failed")
    raise

  _ = document_repository.update_document_status(document_id, tenant_id, "compliance_completed")

  metadata = document.metadata if isinstance(document.metadata, dict) else {}
  budget_raw = metadata.get("budget")
  budget_entry: dict[str, object] = budget_raw if isinstance(budget_raw, dict) else {}
  deadline_raw = metadata.get("deadline")
  deadline_entry: dict[str, object] = deadline_raw if isinstance(deadline_raw, dict) else {}
  category_raw = metadata.get("category")
  category_entry: dict[str, object] = category_raw if isinstance(category_raw, dict) else {}

  web_base_url = os.getenv("WEB_BASE_URL", "http://localhost:3000")
  compliance_event = build_event(
    EVENT_COMPLIANCE_COMPLETED,
    {
      "document_id": document_id,
      "tenant_id": tenant_id,
      "document_filename": document.filename,
      "status": "compliance_completed",
      "eligibility_score": eligibility_score,
      "recommendation": recommendation,
      "budget": budget_entry.get("value"),
      "deadline": deadline_entry.get("value"),
      "category": category_entry.get("value"),
      "document_link": f"{web_base_url}/dashboard/tenders/{document_id}/qualification",
      "report": report,
    },
  )
  publish_event(EVENT_COMPLIANCE_COMPLETED, compliance_event)
