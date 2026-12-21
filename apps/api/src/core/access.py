"""Ownership checks: a record is visible only if its document belongs to the caller's tenant.

A record from another tenant answers 404, the same as a missing one, so ids cannot be probed.
"""

from fastapi import HTTPException

from . import document_repository
from .auth import TenantContext


def _not_found(what: str) -> HTTPException:
    return HTTPException(status_code=404, detail={"message": f"{what} not found", "code": "not_found", "field": None})


def require_document(document_id: str, tenant: TenantContext) -> document_repository.DocumentRecord:
    document = document_repository.get_document(document_id, tenant.tenant_id)
    if document is None:
        raise _not_found("Document")
    return document


def require_response(response_id: str, tenant: TenantContext) -> dict[str, object]:
    response = document_repository.get_response(response_id)
    if response is None:
        raise _not_found("Response")
    require_document(str(response["document_id"]), tenant)
    return dict(response)


def require_export(export_id: str, tenant: TenantContext) -> dict[str, object]:
    export = document_repository.get_export(export_id)
    if export is None:
        raise _not_found("Export")
    try:
        require_document(str(export["document_id"]), tenant)
    except HTTPException:
        raise _not_found("Export") from None
    return dict(export)
