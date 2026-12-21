from typing import Mapping

from fastapi import HTTPException

from ..core import document_repository
from ..core.auth import CurrentTenant

COMPLIANCE_ENDPOINTS = [
    "GET /api/v1/documents/{id}/compliance",
    "POST /api/v1/documents/{id}/compliance/check",
    "GET /api/v1/documents/{id}/compliance/score",
    "PUT /api/v1/documents/{id}/compliance/{requirement_id}",
]


RECOMMENDATION_TO_GO_NO_GO = {"eligible": "go", "not_eligible": "no-go", "review_required": "review"}


def _transform_requirement(
    record: Mapping[str, object],
    document_id: str,
) -> dict[str, object]:
    met = record.get("met")
    weight = record.get("weight")
    if met is True:
        status = "met"
    elif met is False:
        status = "unmet"
    else:
        status = "review"
    return {
        "id": record.get("id", ""),
        "tender_id": document_id,
        "clause": record.get("requirement_code", "") or "",
        "requirement": record.get("requirement_text", ""),
        "category": record.get("category") or "other",
        "mandatory": weight >= 2 if isinstance(weight, (int, float)) else False,
        "status": status,
        "evidence": record.get("actual_value", "") or "",
        "created_at": "",
    }


def get_document_compliance(document_id: str, tenant: CurrentTenant) -> dict[str, object]:
    document = document_repository.get_document(document_id, tenant.tenant_id)
    if document is None:
        raise HTTPException(status_code=404, detail="Document not found")

    report = document_repository.get_compliance_report(document_id)
    raw_requirements = document_repository.list_requirements(document_id)
    requirements = [_transform_requirement(r, document_id) for r in raw_requirements]

    if report is None:
        return {
            "id": document_id,
            "eligibility_score": None,
            "recommendation": None,
            "requirements": requirements,
            "report": None,
        }

    return {
        "id": document_id,
        "eligibility_score": report["eligibility_score"],
        "recommendation": report["recommendation"],
        "requirements": requirements,
        "report": report["report"],
    }


def get_compliance_score(document_id: str, tenant: CurrentTenant) -> dict[str, object]:
    document = document_repository.get_document(document_id, tenant.tenant_id)
    if document is None:
        raise HTTPException(status_code=404, detail="Document not found")
    report = document_repository.get_compliance_report(document_id)
    requirements = document_repository.list_requirements(document_id)
    met = sum(1 for r in requirements if r.get("met") is True)
    total = len(requirements)
    score = report["eligibility_score"] if report else None
    recommendation = report["recommendation"] if report else None
    go_no_go = RECOMMENDATION_TO_GO_NO_GO.get(str(recommendation), "review")
    return {
        "id": document_id,
        "eligibility_score": score,
        "total_requirements": total,
        "met_requirements": met,
        "recommendation": recommendation,
        "go_no_go": go_no_go,
    }


def update_compliance_requirement(
    document_id: str,
    requirement_id: str,
    payload: dict[str, object],
    tenant: CurrentTenant,
) -> dict[str, object]:
    document = document_repository.get_document(document_id, tenant.tenant_id)
    if document is None:
        raise HTTPException(status_code=404, detail="Document not found")
    status = str(payload.get("status", ""))
    if status not in ("met", "unmet", "review"):
        raise HTTPException(status_code=400, detail="Invalid status")
    updated = document_repository.update_requirement_status(
        document_id, requirement_id, status, str(payload.get("evidence", ""))
    )
    if updated is None:
        raise HTTPException(status_code=404, detail="Requirement not found")
    from ..services.compliance.engine import rescore_from_stored_requirements

    rescore_from_stored_requirements(document_id)
    return _transform_requirement(updated, document_id)


def run_compliance_check(document_id: str, tenant: CurrentTenant) -> dict[str, object]:
    """Re-evaluate the tender against the current company profile (e.g. after editing it)."""
    from ..services.compliance.engine import evaluate_and_store

    document = document_repository.get_document(document_id, tenant.tenant_id)
    if document is None:
        raise HTTPException(status_code=404, detail="Document not found")
    if not document.chunk_count and not document_repository.list_document_chunks(document_id):
        raise HTTPException(
            status_code=409, detail="The document has not been indexed yet. Wait for processing to finish."
        )
    evaluate_and_store(document_id, tenant.tenant_id)
    return get_compliance_score(document_id)


COMPLIANCE_ROUTES = [
    ("GET", "/documents/{document_id}/compliance", get_document_compliance),
    ("GET", "/documents/{document_id}/compliance/score", get_compliance_score),
    (
        "PUT",
        "/documents/{document_id}/compliance/{requirement_id}",
        update_compliance_requirement,
    ),
    ("POST", "/documents/{document_id}/compliance/check", run_compliance_check),
]
