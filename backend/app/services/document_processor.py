"""Document & Photo processing module: PDF (PyMuPDF + Vision OCR), DOCX, TXT/MD, and Images."""

from __future__ import annotations

import io
from dataclasses import dataclass
from typing import List

import docx
import pymupdf as fitz  # PyMuPDF
from fastapi import HTTPException, UploadFile, status
from PIL import Image

from app.core.config import get_settings
from app.core.security import sanitize_text_input
from app.services.gemini_client import (
    GeminiUnavailableError,
    extract_text_from_image_bytes,
    extract_text_from_scanned_pdf,
)

DOC_EXTENSIONS = {".pdf", ".docx", ".txt", ".md"}
IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp"}
ALLOWED_EXTENSIONS = DOC_EXTENSIONS | IMAGE_EXTENSIONS


@dataclass
class ExtractedDocument:
    text: str
    source_type: str
    filename: str
    size_bytes: int


def _detect_extension(filename: str) -> str:
    lower = (filename or "").lower().strip()
    for ext in ALLOWED_EXTENSIONS:
        if lower.endswith(ext):
            return ext
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Unsupported file format. Accepted: PDF, DOCX, TXT, MD, PNG, JPG, JPEG, WEBP.",
    )


def extract_pdf_bytes(data: bytes) -> str:
    """Extract readable text from a PDF using PyMuPDF."""
    if not data.startswith(b"%PDF"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid PDF file header.",
        )
    try:
        doc = fitz.open(stream=data, filetype="pdf")
        pages = []
        for page in doc:
            pages.append(page.get_text("text"))
        doc.close()
        return "\n".join(pages).strip()
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to parse PDF document: {exc}",
        ) from exc


def render_pdf_pages_as_png(data: bytes, max_pages: int = 5) -> List[bytes]:
    """Render pages of a scanned PDF to PNG bytes for Vision OCR."""
    if not data.startswith(b"%PDF"):
        return []
    rendered: List[bytes] = []
    doc = fitz.open(stream=data, filetype="pdf")
    try:
        for idx, page in enumerate(doc):
            if idx >= max_pages:
                break
            pix = page.get_pixmap(dpi=150)
            rendered.append(pix.tobytes("png"))
    finally:
        doc.close()
    return rendered


def extract_docx_bytes(data: bytes) -> str:
    """Extract paragraphs and table cells from a DOCX file using python-docx."""
    if not data.startswith(b"PK"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid DOCX archive signature.",
        )
    try:
        document = docx.Document(io.BytesIO(data))
        blocks = [p.text.strip() for p in document.paragraphs if p.text and p.text.strip()]
        for table in document.tables:
            for row in table.rows:
                cells = [cell.text.strip() for cell in row.cells if cell.text and cell.text.strip()]
                if cells:
                    blocks.append(" | ".join(cells))
        return "\n".join(blocks).strip()
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to parse DOCX document: {exc}",
        ) from exc


def extract_txt_bytes(data: bytes) -> str:
    """Decode UTF-8 or Latin-1 plain text safely."""
    for encoding in ("utf-8", "utf-8-sig", "latin-1"):
        try:
            return data.decode(encoding).strip()
        except UnicodeDecodeError:
            continue
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Unable to decode text file. Please provide UTF-8 encoded text.",
    )


def normalize_image_bytes(raw_bytes: bytes) -> tuple[bytes, str]:
    """Verify image integrity via Pillow and resize large photos safely."""
    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img.verify()
        with Image.open(io.BytesIO(raw_bytes)) as img:
            rgb = img.convert("RGB")
            rgb.thumbnail((2048, 2048))
            out = io.BytesIO()
            rgb.save(out, format="PNG", optimize=True)
            return out.getvalue(), "image/png"
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid or corrupted image file: {exc}",
        ) from exc


async def process_uploaded_file(file: UploadFile) -> ExtractedDocument:
    """Validate file size, extension, magic bytes, and extract sanitized text (including Vision OCR)."""
    settings = get_settings()
    filename = file.filename or "uploaded_request.txt"
    ext = _detect_extension(filename)

    # Read only one byte beyond the configured cap. Reading the complete upload
    # first would let a large multipart file consume unbounded application memory
    # before the size check below could reject it.
    raw_bytes = await file.read(settings.max_upload_size + 1)
    size_bytes = len(raw_bytes)
    if size_bytes == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if size_bytes > settings.max_upload_size:
        max_mb = settings.max_upload_size / (1024 * 1024)
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {max_mb:.1f} MB.",
        )

    if ext == ".pdf":
        extracted = extract_pdf_bytes(raw_bytes)
        source_type = "pdf"
        if len(extracted.strip()) < 15:
            # Scanned / image-based PDF fallback via Gemini Vision OCR
            pages_png = render_pdf_pages_as_png(raw_bytes)
            if pages_png:
                try:
                    extracted = await extract_text_from_scanned_pdf(pages_png)
                    source_type = "pdf_ocr"
                except GeminiUnavailableError as exc:
                    raise HTTPException(
                        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                        detail=str(exc),
                    ) from exc
                except Exception as exc:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Scanned PDF OCR failed: {exc}",
                    ) from exc
    elif ext == ".docx":
        extracted = extract_docx_bytes(raw_bytes)
        source_type = "docx"
    elif ext in IMAGE_EXTENSIONS:
        png_bytes, mime = normalize_image_bytes(raw_bytes)
        try:
            extracted = await extract_text_from_image_bytes(
                png_bytes,
                mime_type=mime,
                context_hint=f"Uploaded image file: {filename}",
            )
            source_type = "image"
        except GeminiUnavailableError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=str(exc),
            ) from exc
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Photo scanning failed: {exc}",
            ) from exc
    else:
        extracted = extract_txt_bytes(raw_bytes)
        source_type = "txt"

    cleaned = sanitize_text_input(extracted, settings.max_request_chars)
    if len(cleaned) < 15:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Extracted document/image text is too short to analyze (minimum 15 characters).",
        )

    return ExtractedDocument(
        text=cleaned,
        source_type=source_type,
        filename=filename,
        size_bytes=size_bytes,
    )
