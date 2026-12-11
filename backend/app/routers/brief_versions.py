"""Brief editing, version snapshots, restore, and export endpoints."""

from __future__ import annotations

import os
from urllib.parse import urlparse

from fastapi import APIRouter, Depends, Request
from fastapi.responses import Response

from app.core.security import create_clarification_share_token, get_actor_context
from app.db.repository import BriefRepository, get_repository
from app.schemas.analysis import BriefUpdateRequest, ExportRequest, VersionCreateRequest
from app.services.export_service import generate_export

router = APIRouter(prefix="/api", tags=["Brief & Versions & Export"])


@router.post("/projects/{project_id}/brief")
async def save_brief_post(
    project_id: str,
    body: BriefUpdateRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    proj = repo.save_brief(
        project_id=project_id,
        actor=actor,
        sections=body.sections,
        summary=body.summary,
        create_version=body.create_version,
        change_summary=body.change_summary,
    )
    return {"project": proj}


@router.patch("/projects/{project_id}/brief")
async def save_brief_patch(
    project_id: str,
    body: BriefUpdateRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    proj = repo.save_brief(
        project_id=project_id,
        actor=actor,
        sections=body.sections,
        summary=body.summary,
        create_version=body.create_version,
        change_summary=body.change_summary,
    )
    return {"project": proj}


@router.get("/projects/{project_id}/versions")
async def list_brief_versions(
    project_id: str,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    return {"versions": repo.list_versions(project_id, actor)}


@router.post("/projects/{project_id}/versions")
async def create_brief_version(
    project_id: str,
    body: VersionCreateRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    return {"version": repo.create_version(project_id, actor, body.change_summary)}


@router.post("/projects/{project_id}/versions/{version_id}/restore")
async def restore_brief_version(
    project_id: str,
    version_id: str,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    proj = repo.restore_version(project_id, version_id, actor)
    return {"project": proj}


@router.post("/projects/{project_id}/brief/regenerate")
async def regenerate_project_brief(
    project_id: str,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    proj = repo.regenerate_brief(project_id, actor)
    return {"project": proj}


@router.post("/projects/{project_id}/export")
async def export_project_brief(
    request: Request,
    project_id: str,
    body: ExportRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    detail = repo.get_project_detail(project_id, actor)
    share_url = None
    if body.report_type == "clarification":
        token = create_clarification_share_token(project_id)
        origin = request.headers.get("origin")
        if not origin:
            referer = request.headers.get("referer")
            if referer and "://" in referer:
                parsed = urlparse(referer)
                origin = f"{parsed.scheme}://{parsed.netloc}"
            else:
                forwarded_host = request.headers.get("x-forwarded-host") or request.headers.get("host")
                forwarded_proto = request.headers.get("x-forwarded-proto") or request.url.scheme or "https"
                if forwarded_host:
                    origin = f"{forwarded_proto}://{forwarded_host}"
                else:
                    vercel_url = os.environ.get("VERCEL_PROJECT_PRODUCTION_URL") or os.environ.get("VERCEL_URL")
                    origin = f"https://{vercel_url}" if vercel_url else "http://localhost:3000"
        share_url = f"{origin.rstrip('/')}/clarify/{token}"
    file_bytes, media_type, filename = generate_export(
        detail,
        fmt=body.format.value,
        include_original_request=body.include_original_request,
        report_type=body.report_type,
        share_url=share_url,
    )
    repo.add_activity(project_id, actor, "brief_exported", f"Exported brief as {body.format.value.upper()}", filename)
    return Response(
        content=file_bytes,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
