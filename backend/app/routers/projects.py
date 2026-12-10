"""Project and Demo management endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, status

from app.core.security import get_actor_context
from app.db.repository import BriefRepository, get_repository
from app.schemas.analysis import ProjectCreateRequest, ProjectUpdateRequest
from app.services.demo_seed import DEMO_PROJECT_CATEGORY, build_demo_analysis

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


@router.post("/demo/load")
async def load_demo_project(
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    """Create or return an isolated demo project for the caller's session so edits don't collide across judges."""
    existing = repo.list_projects(actor)
    session_demo = next(
        (p for p in existing if p.get("is_demo") and p.get("owner_session_id") == actor["session_id"]),
        None,
    )
    if session_demo:
        return repo.get_project_detail(session_demo["id"], actor)

    demo_output = build_demo_analysis()
    return repo.save_full_analysis(
        analysis=demo_output,
        actor=actor,
        category=DEMO_PROJECT_CATEGORY,
        additional_context="Curated Hackathon Live Demo dataset demonstrating contradictions, missing decisions, and verified evidence.",
        analysis_depth="standard",
        source_type="demo",
        is_demo=True,
        model_used="demo-curated-v1",
    )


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
