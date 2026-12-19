from pathlib import Path

from fastapi import HTTPException
from fastapi.responses import FileResponse

from ..core import document_repository
from ..services.ingestion.constants import DEFAULT_TENANT_ID

EXPORT_ENDPOINTS = [
    "POST /api/v1/documents/{id}/export",
    "GET /api/v1/documents/{id}/exports",
    "GET /api/v1/exports/{id}/download",
]

DOCX_MEDIA_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"


def _to_export_dto(export: dict[str, object]) -> dict[str, object]:
    export_id = str(export.get("id", ""))
    document_id = str(export.get("document_id", ""))
    format_type = str(export.get("format", "docx")) or "docx"
    return {
        "id": export_id,
        "tender_id": document_id,
        "response_id": str(export.get("response_id", "")),
        "type": format_type,
        "status": str(export.get("status", "")),
        "filename": f"response_{document_id[:8]}.{format_type}",
        "created_at": str(export.get("created_at", "")),
        "download_url": f"/api/v1/exports/{export_id}/download",
    }


# Plain `def`: DOCX generation is blocking work, so FastAPI runs it in a thread.
def export_document(
    document_id: str,
    payload: dict[str, object] | None = None,
    tenant_id: str | None = None,
) -> dict[str, object]:
    """Export a draft response to DOCX. Uses the latest draft if no response_id is given."""
    from ..services.export.worker import export_to_docx

    payload = payload or {}
    tenant_id = tenant_id or DEFAULT_TENANT_ID
    format_type = str(payload.get("format") or payload.get("type") or "docx")
    if format_type != "docx":
        raise HTTPException(status_code=400, detail="Only DOCX export is supported")

    if document_repository.get_document(document_id, tenant_id) is None:
        raise HTTPException(status_code=404, detail="Document not found")

    response_id = str(payload.get("response_id") or "")
    if not response_id:
        responses = document_repository.list_responses(document_id)
        if not responses:
            raise HTTPException(
                status_code=400,
                detail="No draft response yet. Generate a response before exporting.",
            )
        response_id = str(responses[0]["id"])

    response = document_repository.get_response(response_id)
    if response is None:
        raise HTTPException(status_code=404, detail="Response not found")
    if response["document_id"] != document_id:
        raise HTTPException(status_code=400, detail="Response does not belong to this document")

    _, export_id = export_to_docx(response_id, tenant_id=tenant_id)
    export = document_repository.get_export(export_id)
    if export is None:
        raise HTTPException(status_code=500, detail="Failed to create export record")
    return _to_export_dto(dict(export))


def list_document_exports(document_id: str, tenant_id: str | None = None) -> dict[str, object]:
    exports = document_repository.list_exports(document_id, tenant_id or DEFAULT_TENANT_ID)
    items = [_to_export_dto(dict(export)) for export in exports]
    return {"items": items, "total": len(items)}


def download_export(export_id: str) -> FileResponse:
    export = document_repository.get_export(export_id)
    if export is None:
        raise HTTPException(status_code=404, detail="Export not found")

    file_path = str(export.get("file_path", ""))
    if not file_path or not Path(file_path).exists():
        raise HTTPException(status_code=404, detail="Export file not found")

    format_type = str(export.get("format", "docx")) or "docx"
    return FileResponse(
        path=file_path,
        media_type=DOCX_MEDIA_TYPE,
        filename=f"response_{str(export['document_id'])[:8]}.{format_type}",
    )


EXPORT_ROUTES = [
    ("POST", "/documents/{document_id}/export", export_document),
    ("GET", "/documents/{document_id}/exports", list_document_exports),
    ("GET", "/exports/{export_id}/download", download_export),
]
