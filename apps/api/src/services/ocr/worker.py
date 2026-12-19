"""Reading step: turn an uploaded document into text.

Strategy (cheapest first):
1. Digital PDF / DOCX / TXT: read the text locally (instant, free, no rate limit).
2. Scanned PDF pages (no text layer): send only those pages to Mistral OCR.
3. If Mistral is unavailable but most of the document was read locally, continue
   with what we have instead of failing the whole document.
"""

import logging
from pathlib import Path
from types import SimpleNamespace
from typing import Any

from ...core import document_repository
from ...core.file_storage import save_ocr_artifact
from ...core.pipeline_events import EVENT_OCR_COMPLETE, QUEUE_OCR, build_event
from ...core.rabbitmq import consume, publish_event
from ...core.retry import with_retry
from .local_text import extract_docx_text, extract_pdf_pages, is_scanned
from .serializer import build_ocr_artifact, extract_markdown_text

logger = logging.getLogger(__name__)

MISTRAL_OCR_MODEL = "mistral-ocr-latest"


def _pages_response(page_texts: list[str]) -> SimpleNamespace:
    """Same shape as a Mistral OCR response, so the serializer handles both."""
    return SimpleNamespace(
        pages=[{"index": index, "markdown": text} for index, text in enumerate(page_texts)]
    )


def _mistral_ocr_pages(file_path: Path, filename: str, page_indexes: list[int] | None) -> list[str]:
    """OCR the given pages (all pages if None) with Mistral; returns markdown per requested page."""
    from .client import create_mistral_client

    client = create_mistral_client()
    content = file_path.read_bytes()
    uploaded_file = with_retry(
        lambda: client.files.upload(file={"file_name": filename, "content": content}, purpose="ocr"),
        what="Mistral file upload",
    )
    signed_url = with_retry(
        lambda: client.files.get_signed_url(file_id=uploaded_file.id),
        what="Mistral signed URL",
    )
    options: dict[str, Any] = {}
    if page_indexes is not None:
        options["pages"] = page_indexes
    response = with_retry(
        lambda: client.ocr.process(
            model=MISTRAL_OCR_MODEL,
            document={"type": "document_url", "document_url": signed_url.url},
            table_format="markdown",
            extract_header=True,
            extract_footer=True,
            **options,
        ),
        what="Mistral OCR",
    )
    pages = getattr(response, "pages", []) or []
    return [str(getattr(page, "markdown", "") or "") for page in pages]


def read_document(file_path: Path, filename: str) -> tuple[list[str], str]:
    """Return (text per page, engine used). Raises if nothing could be read."""
    suffix = file_path.suffix.lower()

    if suffix == ".txt":
        return [file_path.read_text(encoding="utf-8", errors="replace")], "local-text"

    if suffix == ".docx":
        text = extract_docx_text(file_path)
        if text and text.strip():
            return [text], "local-docx"

    if suffix == ".pdf":
        page_texts = extract_pdf_pages(file_path)
        if page_texts is not None:
            scanned = [index for index, text in enumerate(page_texts) if is_scanned(text)]
            if not scanned:
                return page_texts, "local-pdf"

            logger.info(
                "%s: %d of %d pages have no text layer, sending them to Mistral OCR",
                filename, len(scanned), len(page_texts),
            )
            try:
                ocr_texts = _mistral_ocr_pages(file_path, filename, scanned)
                for index, text in zip(scanned, ocr_texts):
                    page_texts[index] = text
                return page_texts, "hybrid"
            except Exception as error:
                readable = len(page_texts) - len(scanned)
                if readable > 0 and readable >= len(page_texts) / 2:
                    logger.warning(
                        "%s: Mistral OCR unavailable (%s); continuing with the %d pages read locally",
                        filename, str(error)[:120], readable,
                    )
                    return page_texts, "local-pdf-partial"
                raise

    # Images, .doc, or unreadable files: full OCR.
    return _mistral_ocr_pages(file_path, filename, None), "mistral"


def process_document_uploaded(event_payload: dict[str, Any]) -> None:
    payload = event_payload.get("payload", event_payload)
    document_id = str(payload.get("document_id", ""))
    tenant_id = str(payload.get("tenant_id", "00000000-0000-0000-0000-000000000001"))
    storage_path = str(payload.get("storage_path", ""))
    filename = str(payload.get("filename", "uploaded-file"))

    if not document_id:
        raise RuntimeError("document_uploaded event missing document_id")

    if not storage_path:
        _ = document_repository.update_document_status(document_id, tenant_id, "ocr_failed")
        raise RuntimeError("document_uploaded event missing storage_path")

    file_path = Path(storage_path)
    if not file_path.exists():
        _ = document_repository.update_document_status(document_id, tenant_id, "ocr_failed")
        raise RuntimeError(f"OCR storage path not found: {storage_path}")

    try:
        page_texts, engine = read_document(file_path, filename)
        if not any(text.strip() for text in page_texts):
            raise RuntimeError("No text could be extracted from the document")
    except Exception:
        # Without this the document would stay in "ocr_processing" forever.
        _ = document_repository.update_document_status(document_id, tenant_id, "ocr_failed")
        raise

    response = _pages_response(page_texts)
    ocr_text = extract_markdown_text(response)
    logger.info(
        "Read %s with %s: %d pages, %d characters", filename, engine, len(page_texts), len(ocr_text)
    )

    artifact_payload = build_ocr_artifact(document_id, tenant_id, filename, response, ocr_text)
    artifact_payload["model"] = MISTRAL_OCR_MODEL if engine in {"mistral", "hybrid"} else engine
    artifact_payload["engine"] = engine
    ocr_json_path = save_ocr_artifact(document_id, artifact_payload)

    completion_event = build_event(
        EVENT_OCR_COMPLETE,
        {
            "document_id": document_id,
            "tenant_id": tenant_id,
            "filename": filename,
            "ocr_text": ocr_text,
            "ocr_json_path": ocr_json_path,
            "status": "ocr_complete",
        },
    )
    _ = document_repository.update_document_status(document_id, tenant_id, "ocr_complete")
    publish_event(EVENT_OCR_COMPLETE, completion_event)


def run_ocr_worker() -> None:
    consume(QUEUE_OCR, process_document_uploaded)
