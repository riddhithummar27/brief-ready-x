"""Project and Demo management endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, status

from app.core.security import get_actor_context
from app.db.repository import BriefRepository, get_repository
from app.schemas.analysis import ProjectCreateRequest, ProjectUpdateRequest

router = APIRouter(prefix="/api", tags=["Projects"])


@router.get("/projects")
async def list_projects(
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    projects = repo.list_projects(actor)
    return {"projects": projects, "session_id": actor["session_id"]}


@router.post("/projects", status_code=status.HTTP_201_CREATED)
async def create_project(
    body: ProjectCreateRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    proj = repo.create_empty_project(body.name, body.category, body.summary, actor)
    return {"project": proj, "session_id": actor["session_id"]}


@router.get("/projects/{project_id}")
async def get_project(
    project_id: str,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    return repo.get_project_detail(project_id, actor)


@router.patch("/projects/{project_id}")
async def patch_project(
    project_id: str,
    body: ProjectUpdateRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    updates = body.model_dump(exclude_unset=True)
    return {"project": repo.update_project(project_id, actor, updates)}


@router.post("/projects/{project_id}/duplicate", status_code=status.HTTP_201_CREATED)
async def duplicate_existing_project(
    project_id: str,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    return repo.duplicate_project(project_id, actor)


@router.delete("/projects/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_project(
    project_id: str,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    repo.delete_project(project_id, actor)
    return None


@router.get("/notifications")
async def get_notifications(
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    return {"notifications": repo.list_notifications(actor)}
