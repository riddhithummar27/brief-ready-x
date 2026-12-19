"""Deliverables, Client Questions, Risks, and Impact Preview endpoints."""

from __future__ import annotations

import html
import re
import secrets
from urllib.parse import urlsplit

from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.core.security import (
    get_actor_context,
    limiter,
)
from app.db.repository import BriefRepository, get_repository
from app.schemas.analysis import (
    CollaborationEmailComposeRequest,
    CollaborationEmailSendRequest,
    CollaborationSettingsRequest,
    DeliverableCreateRequest,
    DeliverableUpdateRequest,
    FollowupGenerateRequest,
    ImpactPreviewRequest,
    PublicClarificationSubmitRequest,
    PublicRequirementApprovalRequest,
    ProjectShareLinkCreateRequest,
    QuestionCreateRequest,
    QuestionUpdateRequest,
    RiskUpdateRequest,
)
from app.services.collaboration_service import (
    build_mailto_url,
    compose_personalized_clarification_email,
    generate_conversational_followup_questions,
    resolve_smtp_config,
    send_smtp_email,
    validate_email_address,
)
from app.services.gemini_client import GeminiUnavailableError
from app.services.impact_service import evaluate_impact_preview

router = APIRouter(prefix="/api", tags=["Deliverables & Questions"])


@router.post("/projects/{project_id}/deliverables", status_code=status.HTTP_201_CREATED)
async def add_deliverable(
    project_id: str,
    body: DeliverableCreateRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    payload = body.model_dump()
    payload["category"] = body.category.value
    payload["priority"] = body.priority.value
    return {"deliverable": repo.create_deliverable(project_id, actor, payload)}


@router.patch("/deliverables/{deliverable_id}")
async def update_deliverable(
    deliverable_id: str,
    body: DeliverableUpdateRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    updates = body.model_dump(exclude_unset=True)
    for k in ("category", "priority"):
        if k in updates and updates[k] is not None:
            updates[k] = updates[k].value
    return {"deliverable": repo.update_deliverable(deliverable_id, actor, updates)}


@router.post("/projects/{project_id}/questions", status_code=status.HTTP_201_CREATED)
async def add_question(
    project_id: str,
    body: QuestionCreateRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    payload = body.model_dump()
    payload["priority"] = body.priority.value
    return {"question": repo.create_question(project_id, actor, payload)}


@router.patch("/questions/{question_id}")
async def update_question(
    question_id: str,
    body: QuestionUpdateRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    updates = body.model_dump(exclude_unset=True)
    if "priority" in updates and updates["priority"] is not None:
        updates["priority"] = updates["priority"].value
    return {"question": repo.update_question(question_id, actor, updates)}


@router.delete("/questions/{question_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_question(
    question_id: str,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    repo.delete_question(question_id, actor)
    return None


@router.post("/projects/{project_id}/questions/share-link")
async def create_question_share_link(
    project_id: str,
    body: ProjectShareLinkCreateRequest = ProjectShareLinkCreateRequest(),
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    repo.get_project_raw(project_id, actor)
    created = repo.create_client_share_link(project_id, actor, body.expires_in_days)
    token = created["share_token"]
    return {**created, "share_path": f"/clarify/{token}"}


@router.get("/projects/{project_id}/questions/share-links")
async def list_question_share_links(
    project_id: str,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    return {"links": repo.list_client_share_links(project_id, actor)}


@router.delete("/projects/{project_id}/questions/share-links/{link_id}")
async def revoke_question_share_link(
    project_id: str,
    link_id: str,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    return {"link": repo.revoke_client_share_link(project_id, link_id, actor)}


@router.get("/public/clarify/{token}")
@limiter.limit("60/minute")
async def get_public_clarification(
    request: Request,
    token: str,
    repo: BriefRepository = Depends(get_repository),
):
    project_id = repo.resolve_client_share_link(token)["project_id"]
    return repo.get_public_clarification_bundle(project_id)


@router.post("/public/clarify/{token}/submit")
@limiter.limit("10/minute")
async def submit_public_clarification(
    request: Request,
    token: str,
    body: PublicClarificationSubmitRequest,
    repo: BriefRepository = Depends(get_repository),
):
    project_id = repo.resolve_client_share_link(token)["project_id"]
    return repo.submit_public_clarification_answers(
        project_id, [a.model_dump() for a in body.answers], body.client_name, body.client_email
    )


@router.post("/public/clarify/{token}/approve")
@limiter.limit("10/minute")
async def approve_public_requirements_endpoint(
    request: Request,
    token: str,
    body: PublicRequirementApprovalRequest,
    repo: BriefRepository = Depends(get_repository),
):
    project_id = repo.resolve_client_share_link(token)["project_id"]
    return repo.approve_public_requirements(
        project_id=project_id,
        approved_codes=body.approved_codes,
        client_name=body.client_name,
        client_email=body.client_email,
        approval_note=body.approval_note,
    )


@router.get("/projects/{project_id}/collaboration")
async def get_project_collaboration(
    project_id: str,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    detail = repo.get_project_detail(project_id, actor)
    smtp_cfg = resolve_smtp_config()
    return {
        "collaboration": detail["collaboration"],
        "activity": detail.get("activity", []),
        "smtp_status": {
            "configured": smtp_cfg["configured"],
            "host": smtp_cfg["host"],
            "port": smtp_cfg["port"],
            "from_addr": smtp_cfg["from_addr"],
            "user_masked": (smtp_cfg["user"][:3] + "***" + smtp_cfg["user"][smtp_cfg["user"].find("@"):]) if "@" in smtp_cfg["user"] else ("configured" if smtp_cfg["user"] else ""),
        },
    }


@router.get("/projects/{project_id}/decisions")
async def get_project_decisions(
    project_id: str,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    return {"decisions": repo.list_project_decisions(project_id, actor)}


@router.post("/projects/{project_id}/scope-baselines")
async def freeze_project_scope(
    project_id: str,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    baseline = repo.freeze_approved_scope(project_id, actor)
    return {"project_id": project_id, "baseline": baseline}


@router.patch("/projects/{project_id}/collaboration")
async def update_project_collaboration(
    project_id: str,
    body: CollaborationSettingsRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    updates = body.model_dump(exclude_unset=True)
    if updates.get("client_email"):
        try:
            updates["client_email"] = validate_email_address(updates["client_email"])
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
    collab = repo.update_collaboration_state(project_id, actor, updates)
    return {"collaboration": collab}


@router.post("/projects/{project_id}/collaboration/compose-email")
@limiter.limit("10/minute")
async def compose_project_clarification_email(
    request: Request,
    project_id: str,
    body: CollaborationEmailComposeRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    try:
        clean_email = validate_email_address(body.client_email)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    detail = repo.get_project_detail(project_id, actor)
    token = repo.create_client_share_link(project_id, actor)["share_token"]
    base = (body.portal_base_url or "http://localhost:3000").rstrip("/")
    share_url = f"{base}/clarify/{token}"
    draft = await compose_personalized_clarification_email(
        detail=detail,
        share_url=share_url,
        client_email=clean_email,
        client_name=body.client_name,
        mode=body.mode,
        custom_note=body.custom_note,
    )
    smtp_cfg = resolve_smtp_config()
    draft["smtp_configured"] = smtp_cfg["configured"]
    draft["mailto_url"] = build_mailto_url(clean_email, draft["subject"], draft["body_text"])
    return draft


@router.post("/projects/{project_id}/collaboration/send-email")
@limiter.limit("5/minute")
async def send_project_clarification_email(
    request: Request,
    project_id: str,
    body: CollaborationEmailSendRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    try:
        clean_email = validate_email_address(body.client_email)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    detail = repo.get_project_detail(project_id, actor)
    base = (body.portal_base_url or "http://localhost:3000").rstrip("/")
    smtp_override_dict = body.smtp_override.model_dump() if body.smtp_override else None
    smtp_ready = bool(resolve_smtp_config(smtp_override_dict)["configured"])
    parsed_share = None
    if body.share_url:
        parsed_share = urlsplit(body.share_url.strip())
        if parsed_share.scheme not in {"http", "https"} or not re.fullmatch(r"/clarify/[A-Za-z0-9._-]+/?", parsed_share.path):
            raise HTTPException(status_code=400, detail="The preview share link is invalid. Compose the email again.")
    final_subject = (body.subject or "").strip() or f"Clarification questions for {detail['project'].get('name', 'your project')}"
    unanswered_count = sum(1 for question in detail.get("client_questions", []) if question.get("status") not in ("answered", "dismissed"))
    share_url = body.share_url.strip() if body.share_url else ""
    send_key = body.idempotency_key or secrets.token_urlsafe(24)
    claim = repo.claim_email_send_safe(project_id, actor, send_key)
    if not claim["claimed"]:
        if claim["status"] == "processing":
            raise HTTPException(status_code=409, detail="This email request is already being processed. Please wait before retrying.")
        cached = claim.get("response") or {}
        if claim["status"] == "failed":
            raise HTTPException(status_code=502, detail=cached.get("message") or "The previous email attempt failed. Start a new send attempt to retry.")
        return {**cached, "duplicate_prevented": True}

    try:
        if parsed_share:
            share_url = body.share_url.strip()
        else:
            token = repo.create_client_share_link(
                project_id,
                actor,
                revoke_existing=smtp_ready,
            )["share_token"]
            share_url = f"{base}/clarify/{token}"

        draft = await compose_personalized_clarification_email(
            detail=detail,
            share_url=share_url,
            client_email=clean_email,
            client_name=body.client_name,
            mode=body.mode,
            custom_note=body.custom_note,
        )
        final_subject = (body.subject or "").strip() or draft["subject"]
        custom_text_trimmed = (body.body_text or "").strip()
        final_text = custom_text_trimmed or draft["body_text"]
        if (body.body_html or "").strip():
            final_html = body.body_html.strip()
        elif custom_text_trimmed:
            escaped_lines = "<br/>".join(html.escape(line) for line in custom_text_trimmed.splitlines())
            final_html = (
                '<div style="font-family:Inter,Segoe UI,Arial,sans-serif;max-width:640px;'
                'margin:0 auto;padding:24px;color:#172443;font-size:14px;line-height:1.6;">'
                f"{escaped_lines}</div>"
            )
        else:
            final_html = draft["body_html"]

        delivery = send_smtp_email(
            to_email=clean_email,
            subject=final_subject,
            body_text=final_text,
            body_html=final_html,
            smtp_override=body.smtp_override.model_dump() if body.smtp_override else None,
        )
    except Exception as exc:
        failure_message = str(exc) if "SMTP" in str(exc) or "App Password" in str(exc) else "Email delivery failed. Check the email provider settings or recipient address and retry."
        try:
            repo.complete_email_send_safe(
                project_id,
                actor,
                send_key,
                "failed",
                {"sent": False, "delivery_status": "failed", "provider": "smtp", "message": failure_message},
            )
            repo.record_email_outreach(
                project_id=project_id,
                actor=actor,
                client_email=clean_email,
                client_name=body.client_name,
                mode=body.mode,
                subject=final_subject,
                delivery_result={"sent": False, "delivery_status": "failed", "provider": "smtp"},
                reminder_hours=body.reminder_hours,
                auto_followup_enabled=False,
                unanswered_count=unanswered_count,
            )
        except Exception:
            pass
        raise HTTPException(status_code=502, detail=failure_message) from exc

    collab = repo.record_email_outreach(
        project_id=project_id,
        actor=actor,
        client_email=clean_email,
        client_name=body.client_name,
        mode=body.mode,
        subject=final_subject,
        delivery_result=delivery,
        reminder_hours=body.reminder_hours,
        auto_followup_enabled=body.auto_followup_enabled,
        unanswered_count=draft["unanswered_count"],
    )
    response = {
        **delivery,
        "share_url": share_url,
        "subject": final_subject,
        "body_text": final_text,
        "collaboration": collab,
    }
    cached_response = {key: value for key, value in response.items() if key != "body_text"}
    repo.complete_email_send_safe(project_id, actor, send_key, "completed", cached_response)
    return response


@router.post("/projects/{project_id}/collaboration/followup-questions")
@limiter.limit("6/minute")
async def generate_project_followup_questions(
    request: Request,
    project_id: str,
    body: FollowupGenerateRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    detail = repo.get_project_detail(project_id, actor)
    generated = await generate_conversational_followup_questions(detail, body.focus_note)
    created = [repo.create_question(project_id, actor, item) for item in generated]
    if created:
        repo.add_activity(
            project_id,
            actor,
            "followup_questions_generated",
            f"Generated {len(created)} AI follow-up question(s)",
            "; ".join(q["question_text"][:70] for q in created),
            "info",
        )
    return {"added_count": len(created), "questions": created}


@router.patch("/risks/{risk_id}")
async def update_risk(
    risk_id: str,
    body: RiskUpdateRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    updates = body.model_dump(exclude_unset=True)
    if "severity" in updates and updates["severity"] is not None:
        updates["severity"] = updates["severity"].value
    return {"risk": repo.update_risk(risk_id, actor, updates)}


@router.post("/projects/{project_id}/impact-preview")
@limiter.limit("6/minute")
async def preview_scope_impact(
    request: Request,
    project_id: str,
    body: ImpactPreviewRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    detail = repo.get_project_detail(project_id, actor)
    try:
        result = await evaluate_impact_preview(
            detail,
            body.proposed_change,
            target_requirement_code=body.target_requirement_code,
        )
        return result
    except GeminiUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Impact preview failed: {exc}") from exc
