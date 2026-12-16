"""AI Project Blueprint & Development Roadmap router."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import Response

from app.core.security import get_actor_context, limiter
from app.db.repository import BriefRepository, get_repository
from app.schemas.analysis import BlueprintExportRequest, BlueprintGenerateRequest, BlueprintUpdateRequest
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
@limiter.limit("6/minute")
async def generate_and_save_blueprint(
    request: Request,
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


@router.put("/projects/{project_id}/blueprint")
async def update_project_blueprint(
    project_id: str,
    body: BlueprintUpdateRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    detail = repo.get_project_detail(project_id, actor)
    if not detail.get("blueprint"):
        raise HTTPException(status_code=404, detail="Generate a project blueprint before editing its roadmap.")
    if body.blueprint.project_id != project_id:
        raise HTTPException(status_code=400, detail="Blueprint project id does not match this project.")
    valid_codes = {
        str(item.get("code") or "").upper()
        for item in detail.get("requirements", [])
        if item.get("classification") == "confirmed" or item.get("status") == "resolved"
    }
    for module in body.blueprint.modules:
        for task in module.tasks:
            invalid_codes = {str(code).upper() for code in task.related_requirement_codes} - valid_codes
            if invalid_codes:
                raise HTTPException(status_code=400, detail="Roadmap tasks must link only to confirmed or resolved requirements.")
    blueprint = body.blueprint.model_dump()
    blueprint["effort"]["total_estimated_hours"] = sum(
        task["estimated_hours"] for module in blueprint["modules"] for task in module["tasks"]
    )
    saved = repo.save_project_blueprint(project_id, actor, blueprint)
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
