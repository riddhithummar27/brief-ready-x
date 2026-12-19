"""Provider-shaped issue files generated from client-approved project scope."""

from __future__ import annotations

import csv
import io
import json
import re

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response

from app.core.security import get_actor_context
from app.db.repository import BriefRepository, get_repository

router = APIRouter(prefix="/api", tags=["Issue Exports"])


def _spreadsheet_safe(value: str) -> str:
    value = value.replace("\x00", "").strip()
    return f"'{value}" if value.startswith(("=", "+", "-", "@", "\t", "\r")) else value


def _issue_rows(detail: dict) -> list[dict[str, str | list[str]]]:
    collab = detail.get("collaboration") or {}
    approved = {str(code).strip().upper() for code in collab.get("approved_requirement_codes", [])}
    requirements = [
        req for req in detail.get("requirements", [])
        if (req.get("code") or "").upper() in approved
    ]
    deliverables = [
        item for item in detail.get("deliverables", [])
        if ((item.get("related_requirement_code") or "").upper() in approved)
        or (item.get("source_origin") == "user_added" and not item.get("related_requirement_code"))
    ]
    issues: list[dict[str, str | list[str]]] = []
    for req in requirements:
        code = req.get("code") or req.get("id") or "REQ"
        title = str(req.get("title") or "Requirement").strip()
        evidence = [
            str(item.get("quote") or "").strip()
            for item in req.get("evidence", [])
            if item.get("verified_in_source") and item.get("quote")
        ]
        body = "\n\n".join(filter(None, [
            str(req.get("description") or "").strip(),
            f"Priority: {req.get('priority', 'medium')} · Classification: {req.get('classification', 'confirmed')}",
            f"Approved scope code: {code}",
            "Source evidence:\n" + "\n".join(f"> {quote}" for quote in evidence) if evidence else "",
        ]))
        issues.append({
            "title": f"{code} · {title}", "body": body,
            "priority": str(req.get("priority") or "medium"),
            "labels": ["briefready", "approved-scope", str(req.get("classification") or "confirmed")],
        })
    for item in deliverables:
        code = str(item.get("related_requirement_code") or "").strip()
        body = "\n\n".join(filter(None, [
            str(item.get("description") or "").strip(),
            f"Category: {item.get('category', 'Backend')}",
            f"Related approved requirement: {code}" if code else "Added by the project team.",
        ]))
        issues.append({
            "title": str(item.get("title") or "Project deliverable"), "body": body,
            "priority": str(item.get("priority") or "medium"),
            "labels": ["briefready", "deliverable", str(item.get("category") or "backend").lower()],
        })
    return issues


@router.get("/projects/{project_id}/issue-export/{provider}")
async def export_project_issues(
    project_id: str,
    provider: str,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    provider = provider.lower()
    if provider not in {"jira", "linear", "github"}:
        raise HTTPException(status_code=404, detail="Choose Jira, Linear, or GitHub issue export.")
    detail = repo.get_project_detail(project_id, actor)
    issues = _issue_rows(detail)
    if not issues:
        raise HTTPException(
            status_code=409,
            detail="Approve requirements in the client portal or add an unlinked team deliverable before exporting issues.",
        )

    project_slug = re.sub(r"[^a-z0-9]+", "-", str(detail["project"].get("name") or "project").lower()).strip("-") or "project"
    if provider == "github":
        content = json.dumps(issues, ensure_ascii=False, indent=2)
        media_type, extension = "application/json", "json"
    else:
        output = io.StringIO(newline="")
        writer = csv.writer(output)
        if provider == "jira":
            writer.writerow(["Summary", "Issue Type", "Description", "Priority", "Labels"])
            priority_map = {"critical": "Highest", "high": "High", "medium": "Medium", "low": "Low"}
            for issue in issues:
                writer.writerow([
                    _spreadsheet_safe(str(issue["title"])), "Task",
                    _spreadsheet_safe(str(issue["body"])),
                    priority_map.get(str(issue["priority"]).lower(), "Medium"),
                    ", ".join(issue["labels"]),
                ])
        else:
            writer.writerow(["Title", "Description", "Priority", "Labels"])
            priority_map = {"critical": "Urgent", "high": "High", "medium": "Normal", "low": "Low"}
            for issue in issues:
                writer.writerow([
                    _spreadsheet_safe(str(issue["title"])),
                    _spreadsheet_safe(str(issue["body"])),
                    priority_map.get(str(issue["priority"]).lower(), "Normal"),
                    ", ".join(issue["labels"]),
                ])
        content = output.getvalue()
        media_type, extension = "text/csv; charset=utf-8", "csv"

    repo.add_activity(project_id, actor, "issue_exported", f"Exported {len(issues)} {provider.title()} issue(s)")
    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{project_slug}-{provider}-issues.{extension}"'},
    )
