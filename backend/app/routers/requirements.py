"""Requirements CRUD endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, status

from app.core.security import get_actor_context
from app.db.repository import BriefRepository, get_repository
from app.schemas.analysis import RequirementCreateRequest, RequirementUpdateRequest

router = APIRouter(prefix="/api", tags=["Requirements"])


@router.get("/projects/{project_id}/requirements")
async def list_project_requirements(
    project_id: str,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    return {"requirements": repo.list_requirements(project_id, actor)}


@router.post("/projects/{project_id}/requirements", status_code=status.HTTP_201_CREATED)
async def create_project_requirement(
    project_id: str,
    body: RequirementCreateRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    payload = body.model_dump()
    payload["classification"] = body.classification.value
    payload["priority"] = body.priority.value
    req = repo.create_requirement(project_id, actor, payload)
    return {"requirement": req}


@router.patch("/requirements/{requirement_id}")
async def patch_requirement(
    requirement_id: str,
    body: RequirementUpdateRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    updates = body.model_dump(exclude_unset=True)
    for enum_key in ("classification", "priority", "status"):
        if enum_key in updates and updates[enum_key] is not None:
            updates[enum_key] = updates[enum_key].value
    req = repo.update_requirement(requirement_id, actor, updates)
    return {"requirement": req}


@router.delete("/requirements/{requirement_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_requirement(
    requirement_id: str,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    repo.delete_requirement(requirement_id, actor)
    return None
