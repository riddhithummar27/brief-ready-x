"""Deliverables, Client Questions, Risks, and Impact Preview endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.security import (
    create_clarification_share_token,
    get_actor_context,
    verify_clarification_share_token,
)
from app.db.repository import BriefRepository, get_repository
from app.schemas.analysis import (
    DeliverableCreateRequest,
    DeliverableUpdateRequest,
    ImpactPreviewRequest,
    PublicClarificationSubmitRequest,
    QuestionCreateRequest,
    QuestionUpdateRequest,
    RiskUpdateRequest,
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
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    repo.get_project_raw(project_id, actor)
    token = create_clarification_share_token(project_id)
    return {"share_token": token, "share_path": f"/clarify/{token}"}


@router.get("/public/clarify/{token}")
async def get_public_clarification(
    token: str,
    repo: BriefRepository = Depends(get_repository),
):
    project_id = verify_clarification_share_token(token)
    return repo.get_public_clarification_bundle(project_id)


@router.post("/public/clarify/{token}/submit")
async def submit_public_clarification(
    token: str,
    body: PublicClarificationSubmitRequest,
    repo: BriefRepository = Depends(get_repository),
):
    project_id = verify_clarification_share_token(token)
    return repo.submit_public_clarification_answers(
        project_id, [a.model_dump() for a in body.answers]
    )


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
async def preview_scope_impact(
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
