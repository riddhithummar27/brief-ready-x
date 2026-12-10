"""BriefReady Assistant (context-aware AI chatbot + Photo/PDF scan) endpoints."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile, status

from app.core.config import get_settings
from app.core.security import get_actor_context, limiter, sanitize_text_input
from app.db.repository import BriefRepository, get_repository
from app.schemas.analysis import AnalysisDepth, ChatActionApplyRequest, ChatRequest
from app.services.analysis_pipeline import run_multi_stage_analysis
from app.services.chatbot_service import apply_confirmed_action, handle_chat_turn
from app.services.document_processor import process_uploaded_file
from app.services.gemini_client import GeminiUnavailableError

router = APIRouter(prefix="/api", tags=["Chatbot"])


@router.get("/projects/{project_id}/chat")
async def get_project_chat_history(
    project_id: str,
    conversation_id: Optional[str] = Query(default=None),
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    return repo.list_chat_messages(project_id, actor, conversation_id)


@router.post("/projects/{project_id}/chat/new")
async def start_new_conversation(
    project_id: str,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    return {"conversation": repo.create_new_conversation(project_id, actor), "messages": []}


@router.post("/projects/{project_id}/chat")
@limiter.limit("30/minute")
async def send_chat_message(
    request: Request,
    project_id: str,
    body: ChatRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    try:
        return await handle_chat_turn(
            repo=repo,
            project_id=project_id,
            actor=actor,
            message=body.message,
            conversation_id=body.conversation_id,
            active_section=body.active_section,
        )
    except GeminiUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Assistant request failed: {exc}",
        ) from exc


@router.post("/projects/{project_id}/chat/upload")
@limiter.limit("20/minute")
async def scan_attachment_in_chat(
    request: Request,
    project_id: str,
    file: UploadFile = File(...),
    message: str = Form(default=""),
    conversation_id: Optional[str] = Form(default=None),
    active_section: Optional[str] = Form(default=None),
    run_full_analysis: bool = Form(default=False),
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    """Scan an uploaded Photo (PNG/JPG/WEBP), PDF, DOCX, or TXT directly inside the chatbot."""
    settings = get_settings()
    doc = await process_uploaded_file(file)
    clean_note = sanitize_text_input(message or "", 2000)

    if run_full_analysis:
        proj_name = (
            doc.filename.rsplit(".", 1)[0].replace("_", " ").replace("-", " ").strip()[:80]
            or "Scanned Project Brief"
        )
        try:
            output = await run_multi_stage_analysis(
                project_name=proj_name,
                project_category="Web Application",
                raw_request=doc.text,
                additional_context=clean_note,
                analysis_depth=AnalysisDepth.STANDARD,
            )
            saved = repo.save_full_analysis(
                analysis=output,
                actor=actor,
                category="Web Application",
                additional_context=clean_note,
                analysis_depth="standard",
                source_type=doc.source_type,
                original_filename=doc.filename,
                file_size_bytes=doc.size_bytes,
                is_demo=False,
                model_used=settings.groq_model if settings.is_groq_configured else settings.gemini_model,
            )
        except GeminiUnavailableError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        except Exception as exc:
            raise HTTPException(status_code=502, detail=f"Full X-Ray scan failed: {exc}") from exc

        conv_bundle = repo.list_chat_messages(project_id, actor, conversation_id)
        conv = conv_bundle["conversation"]
        new_proj = saved["project"]
        user_text = f"[Uploaded {doc.source_type}: {doc.filename}] Run full X-Ray analysis" + (
            f"\n{clean_note}" if clean_note else ""
        )
        reply_text = (
            f"Scanned **{doc.filename}** ({doc.source_type}) and created full X-Ray project "
            f"**{new_proj['name']}** (`{new_proj['completeness_score']}%` complete).\n\n"
            f"- **Confirmed:** {len(saved['requirements'])} total requirements analyzed across X-Ray categories\n"
            f"- **Client Questions:** {len(saved['client_questions'])} prioritized questions generated\n"
            f"- **Risks Flagged:** {len(saved['risks'])}\n\n"
            f"Open workspace: /projects/{new_proj['id']}"
        )
        user_msg = repo.append_chat_message(conv["id"], project_id, "user", user_text)
        assistant_msg = repo.append_chat_message(conv["id"], project_id, "assistant", reply_text)
        return {
            "conversation": conv,
            "user_message": user_msg,
            "message": assistant_msg,
            "analyzed_project": new_proj,
            "extracted_text": doc.text[:2000],
            "filename": doc.filename,
            "source_type": doc.source_type,
        }

    try:
        res = await handle_chat_turn(
            repo=repo,
            project_id=project_id,
            actor=actor,
            message=clean_note,
            conversation_id=conversation_id,
            active_section=active_section,
            attachment_text=doc.text,
            attachment_name=doc.filename,
            attachment_type=doc.source_type,
        )
        return {
            **res,
            "extracted_text": doc.text[:2000],
            "filename": doc.filename,
            "source_type": doc.source_type,
        }
    except GeminiUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Assistant scan failed: {exc}") from exc


@router.post("/projects/{project_id}/chat/apply")
async def apply_chat_proposed_action(
    project_id: str,
    body: ChatActionApplyRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    return apply_confirmed_action(
        repo=repo,
        project_id=project_id,
        actor=actor,
        message_id=body.message_id,
        action=body.action,
    )
