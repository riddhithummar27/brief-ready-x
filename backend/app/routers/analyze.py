"""Project request analyzer endpoints (text + PDF/DOCX/TXT upload) calling the 9-stage AI pipeline."""

from __future__ import annotations

import logging
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile, status

from pydantic import ValidationError

from app.core.config import get_settings
from app.core.security import (
    create_clarification_share_token,
    get_actor_context,
    limiter,
    sanitize_text_input,
    validate_meaningful_requirement_text,
)
from app.db.repository import BriefRepository, get_repository
from app.schemas.analysis import AnalysisDepth, AnalyzeTextRequest
from app.services.analysis_pipeline import run_multi_stage_analysis
from app.services.collaboration_service import (
    compose_personalized_clarification_email,
    send_smtp_email,
    validate_email_address,
)
from app.services.document_processor import process_uploaded_file
from app.services.gemini_client import GeminiUnavailableError

logger = logging.getLogger("briefready.analyze")
router = APIRouter(prefix="/api", tags=["Analysis"])


@router.post("/analyze")
@limiter.limit("15/minute")
async def analyze_project_request(
    request: Request,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
    project_name: Optional[str] = Form(default=None),
    project_category: str = Form(default="Web Application"),
    request_text: Optional[str] = Form(default=None),
    additional_context: str = Form(default=""),
    analysis_depth: str = Form(default="standard"),
    client_email: str = Form(default=""),
    custom_email_note: str = Form(default=""),
    custom_email_subject: str = Form(default=""),
    portal_base_url: str = Form(default="http://localhost:3000"),
    send_client_email: bool = Form(default=False),
    file: Optional[UploadFile] = File(default=None),
):
    """Accept either JSON body (`AnalyzeTextRequest`) or multipart form with text and/or PDF/DOCX/TXT file."""
    settings = get_settings()
    content_type = (request.headers.get("content-type") or "").lower()

    source_type = "text"
    original_filename: Optional[str] = None
    file_size: Optional[int] = None

    if "application/json" in content_type:
        try:
            raw_json = await request.json()
            payload = AnalyzeTextRequest.model_validate(raw_json)
        except (ValueError, ValidationError) as exc:
            raise HTTPException(status_code=422, detail="Invalid analysis request.") from exc
        final_name = payload.project_name.strip()
        final_category = payload.project_category.strip()
        final_text = sanitize_text_input(payload.request_text, settings.max_request_chars)
        final_context = sanitize_text_input(payload.additional_context, 10_000)
        depth_enum = payload.analysis_depth
        raw_client_email = payload.client_email.strip()
        final_custom_note = sanitize_text_input(payload.custom_email_note, 2_000)
        final_custom_subject = payload.custom_email_subject.strip()[:240]
        final_portal_base = payload.portal_base_url.strip() or "http://localhost:3000"
        should_send_email = bool(payload.send_client_email and raw_client_email)
    else:
        if not project_name or len(project_name.strip()) < 2:
            raise HTTPException(status_code=400, detail="Project name is required (min 2 characters).")
        final_name = project_name.strip()
        final_category = project_category.strip() or "Web Application"
        final_context = sanitize_text_input(additional_context, 10_000)
        raw_client_email = client_email.strip()
        final_custom_note = sanitize_text_input(custom_email_note, 2_000)
        final_custom_subject = custom_email_subject.strip()[:240]
        final_portal_base = portal_base_url.strip() or "http://localhost:3000"
        should_send_email = bool(send_client_email and raw_client_email)
        try:
            depth_enum = AnalysisDepth(analysis_depth)
        except ValueError:
            depth_enum = AnalysisDepth.STANDARD

        extracted_parts = []
        if request_text and request_text.strip():
            extracted_parts.append(sanitize_text_input(request_text, settings.max_request_chars))
        if file is not None and file.filename:
            doc = await process_uploaded_file(file)
            extracted_parts.append(doc.text)
            source_type = doc.source_type
            original_filename = doc.filename
            file_size = doc.size_bytes

        final_text = "\n\n".join(part for part in extracted_parts if part).strip()
        if len(final_text) < 15:
            raise HTTPException(
                status_code=400,
                detail="Please paste a project request or upload a readable PDF, DOCX, or TXT file (min 15 characters).",
            )

    clean_client_email = ""
    if raw_client_email:
        try:
            clean_client_email = validate_email_address(raw_client_email)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
    elif send_client_email:
        raise HTTPException(status_code=400, detail="Please enter a client email address before sending mail.")

    final_text = sanitize_text_input(final_text, settings.max_request_chars)
    final_text = validate_meaningful_requirement_text(final_text)

    try:
        output = await run_multi_stage_analysis(
            project_name=final_name,
            project_category=final_category,
            raw_request=final_text,
            additional_context=final_context,
            analysis_depth=depth_enum,
        )
    except GeminiUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except Exception as exc:
        logger.exception("Analysis pipeline failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"AI analysis pipeline failed validation or encountered an upstream error: {exc}",
        ) from exc

    saved = repo.save_full_analysis(
        analysis=output,
        actor=actor,
        category=final_category,
        additional_context=final_context,
        analysis_depth=depth_enum.value,
        source_type=source_type,
        original_filename=original_filename,
        file_size_bytes=file_size,
        is_demo=False,
        model_used=settings.groq_model if settings.is_groq_configured else settings.gemini_model,
    )

    if should_send_email and clean_client_email:
        project_id = saved["project"]["id"]
        token = create_clarification_share_token(project_id)
        share_url = f"{final_portal_base.rstrip('/')}/clarify/{token}"
        try:
            draft = await compose_personalized_clarification_email(
                detail=saved,
                share_url=share_url,
                client_email=clean_client_email,
                mode="initial",
                custom_note=final_custom_note,
            )
            final_subject = final_custom_subject or draft["subject"]
            delivery = send_smtp_email(
                to_email=clean_client_email,
                subject=final_subject,
                body_text=draft["body_text"],
                body_html=draft["body_html"],
            )
            collab = repo.record_email_outreach(
                project_id=project_id,
                actor=actor,
                client_email=clean_client_email,
                client_name="",
                mode="initial",
                subject=final_subject,
                delivery_result=delivery,
                reminder_hours=48,
                auto_followup_enabled=True,
                unanswered_count=draft["unanswered_count"],
            )
            saved["collaboration"] = collab
            saved["email_delivery"] = {
                "sent": bool(delivery.get("sent", True)),
                "delivery_status": delivery.get("delivery_status", "sent"),
                "recipient": clean_client_email,
                "share_url": share_url,
                "subject": final_subject,
                "message": delivery.get("message", f"Clarification form link emailed to {clean_client_email}."),
            }
        except Exception as exc:
            logger.warning("Direct clarification email after analysis failed: %s", exc)
            saved["email_delivery"] = {
                "sent": False,
                "delivery_status": "failed",
                "recipient": clean_client_email,
                "share_url": share_url,
                "subject": final_custom_subject or f"{final_name} — Clarification Questions",
                "message": f"Analysis saved, but email delivery failed: {exc}",
            }

    return saved


@router.get("/analyses/{analysis_id}")
async def get_analysis_by_id(
    analysis_id: str,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    return repo.get_analysis(analysis_id, actor)
