"""Brief editing, version snapshots, restore, and export endpoints."""

from __future__ import annotations

import os
from urllib.parse import urlparse

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import Response

from app.core.security import get_actor_context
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


@router.get("/projects/{project_id}/versions/compare")
async def compare_brief_versions(
    project_id: str,
    base_version_id: str,
    target_version_id: str,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    versions = repo.list_versions(project_id, actor)
    base = next((item for item in versions if item["id"] == base_version_id), None)
    target = next((item for item in versions if item["id"] == target_version_id), None)
    if not base or not target:
        raise HTTPException(status_code=404, detail="Choose two saved versions from this project.")

    before = {item.get("code") or item.get("id"): item for item in base.get("requirements_snapshot", [])}
    after = {item.get("code") or item.get("id"): item for item in target.get("requirements_snapshot", [])}
    added = [after[key] for key in sorted(after.keys() - before.keys())]
    removed = [before[key] for key in sorted(before.keys() - after.keys())]
    changed_fields = ("title", "description", "classification", "priority", "status")
    changed = []
    for key in sorted(before.keys() & after.keys()):
        deltas = {
            field: {"before": before[key].get(field), "after": after[key].get(field)}
            for field in changed_fields if before[key].get(field) != after[key].get(field)
        }
        if deltas:
            changed.append({"code": key, "title": after[key].get("title", ""), "changes": deltas})

    old_sections = {item.get("id"): item for item in base.get("brief_snapshot", [])}
    new_sections = {item.get("id"): item for item in target.get("brief_snapshot", [])}
    section_changes = []
    for key in sorted(old_sections.keys() | new_sections.keys(), key=lambda item: str(item)):
        old = old_sections.get(key)
        new = new_sections.get(key)
        if old is None or new is None or old.get("content") != new.get("content") or old.get("title") != new.get("title"):
            section_changes.append({
                "id": key,
                "title": (new or old or {}).get("title", "Brief section"),
                "change": "added" if old is None else "removed" if new is None else "updated",
            })

    scope_count = len(added) + len(removed) + len(changed)
    if scope_count:
        summary = f"{len(added)} requirement(s) added, {len(removed)} removed, and {len(changed)} changed."
    elif section_changes:
        summary = f"No requirement scope changes. {len(section_changes)} brief section(s) changed."
    else:
        summary = "No requirement or brief section changes were found between these versions."
    return {
        "base_version": {"id": base["id"], "version_number": base["version_number"], "change_summary": base["change_summary"]},
        "target_version": {"id": target["id"], "version_number": target["version_number"], "change_summary": target["change_summary"]},
        "scope_summary": summary,
        "added": added,
        "removed": removed,
        "changed": changed,
        "section_changes": section_changes,
    }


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
        token = repo.create_client_share_link(project_id, actor)["share_token"]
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
