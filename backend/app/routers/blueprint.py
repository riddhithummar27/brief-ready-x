"""AI Project Blueprint & Development Roadmap router."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response

from app.core.security import get_actor_context
from app.db.repository import BriefRepository, get_repository
from app.schemas.analysis import BlueprintExportRequest, BlueprintGenerateRequest
from app.services.blueprint_service import generate_project_blueprint
from app.services.export_service import generate_blueprint_export

router = APIRouter(prefix="/api", tags=["Project Blueprint"])


@router.get("/projects/{project_id}/blueprint")
async def get_project_blueprint(
    project_id: str,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    detail = repo.get_project_detail(project_id, actor)
    bp = detail.get("blueprint")
    return {
        "project_id": project_id,
        "blueprint": bp,
        "needs_generation": bp is None,
    }


@router.post("/projects/{project_id}/blueprint/generate")
async def generate_and_save_blueprint(
    project_id: str,
    body: BlueprintGenerateRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    detail = repo.get_project_detail(project_id, actor)
    blueprint_obj = await generate_project_blueprint(
        detail=detail,
        preferred_stack=body.preferred_stack.strip(),
        team_size=body.team_size,
        focus_notes=body.focus_notes.strip(),
    )
    saved = repo.save_project_blueprint(project_id, actor, blueprint_obj.model_dump())
    return {"project_id": project_id, "blueprint": saved}


@router.post("/projects/{project_id}/blueprint/export")
async def export_blueprint_report(
    project_id: str,
    body: BlueprintExportRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    detail = repo.get_project_detail(project_id, actor)
    bp = detail.get("blueprint")
    if not bp:
        raise HTTPException(
            status_code=400,
            detail="Generate the project blueprint first before exporting the Development Readiness Report.",
        )
    content, media_type, filename = generate_blueprint_export(detail, bp, body.format)
    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
