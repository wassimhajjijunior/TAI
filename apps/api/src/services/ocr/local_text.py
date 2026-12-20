"""Local text extraction for documents that already contain text.

Most tender PDFs are digital: their text can be read directly, instantly and for free.
Only pages with no text layer (scans) need the Mistral OCR API.
"""

import logging
from pathlib import Path

logger = logging.getLogger(__name__)

# A page with fewer characters than this is treated as scanned (image only).
MIN_TEXT_CHARS_PER_PAGE = 40


def extract_pdf_pages(path: Path) -> list[str] | None:
    """Return the text of each page, or None if the file can't be read as a PDF."""
    try:
        from pypdf import PdfReader

        reader = PdfReader(str(path))
        if reader.is_encrypted:
            reader.decrypt("")
        pages: list[str] = []
        for page in reader.pages:
            try:
                pages.append((page.extract_text() or "").strip())
            except Exception as error:  # one bad page must not sink the document
                logger.warning("Could not read text of a page in %s: %s", path.name, error)
                pages.append("")
        return pages
    except Exception as error:
        logger.warning("Local PDF text extraction failed for %s: %s", path.name, error)
        return None


def extract_docx_text(path: Path) -> str | None:
    """Return paragraphs and table cells of a .docx file, or None if unreadable."""
    try:
        from docx import Document

        document = Document(str(path))
        parts = [paragraph.text for paragraph in document.paragraphs if paragraph.text.strip()]
        for table in document.tables:
            for row in table.rows:
                cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
                if cells:
                    parts.append(" | ".join(cells))
        return "\n\n".join(parts)
    except Exception as error:
        logger.warning("Local DOCX text extraction failed for %s: %s", path.name, error)
        return None


def is_scanned(page_text: str) -> bool:
    return len(page_text.strip()) < MIN_TEXT_CHARS_PER_PAGE
