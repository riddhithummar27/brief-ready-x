"""Database repository supporting Supabase PostgreSQL and zero-config local SQLite persistence."""

from __future__ import annotations

import contextlib
import hashlib
import json
import os
import re
import secrets
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import HTTPException, status

from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    create_clarification_share_token,
    hash_password,
    hash_verification_code,
    verify_clarification_share_token,
    verify_password,
)
from app.schemas.analysis import (
    BriefSection,
    CompletenessReport,
    DeliverableItem,
    ClientQuestionItem,
    DependencyItem,
    EvidenceItem,
    RequirementClassification,
    RequirementItem,
    RequirementsBucket,
    RequirementStatus,
    RiskItem,
    StructuredAnalysisOutput,
)
from app.services.collaboration_service import detect_scope_changes_from_answers
from app.services.analysis_pipeline import (
    build_agent_council_report,
    compute_completeness_report,
    regenerate_brief_from_project_detail,
)


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _new_uuid() -> str:
    return str(uuid.uuid4())


class BriefRepository:
    """Unified persistence repository with Supabase PostgreSQL primary & SQLite fallback."""

    def __init__(self) -> None:
        settings = get_settings()
        self.use_supabase = settings.is_supabase_configured
        self._supabase = None
        if self.use_supabase:
            from supabase import create_client

            self._supabase = create_client(settings.supabase_url, settings.supabase_service_role_key)
        else:
            db_path = Path(settings.local_db_path)
            if not db_path.is_absolute():
                if os.environ.get("VERCEL"):
                    db_path = Path("/tmp") / db_path.name
                else:
                    db_path = Path(__file__).resolve().parents[2] / db_path
            db_path.parent.mkdir(parents=True, exist_ok=True)
            self.sqlite_path = str(db_path)
            self._init_sqlite()

    @contextlib.contextmanager
    def _conn(self):
        conn = sqlite3.connect(self.sqlite_path, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        try:
            yield conn
            conn.commit()
        finally:
            conn.close()

    def _init_sqlite(self) -> None:
        with self._conn() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS projects (
                    id TEXT PRIMARY KEY,
                    user_id TEXT,
                    owner_session_id TEXT NOT NULL,
                    name TEXT NOT NULL,
                    category TEXT NOT NULL,
                    summary TEXT DEFAULT '',
                    status TEXT DEFAULT 'active',
                    is_demo INTEGER DEFAULT 0,
                    completeness_score INTEGER DEFAULT 0,
                    completeness_explanation TEXT DEFAULT '',
                    completeness_breakdown TEXT DEFAULT '{}',
                    brief_sections TEXT DEFAULT '[]',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS project_requests (
                    id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                    raw_text TEXT NOT NULL,
                    additional_context TEXT DEFAULT '',
                    analysis_depth TEXT DEFAULT 'standard',
                    source_type TEXT DEFAULT 'text',
                    original_filename TEXT,
                    file_size_bytes INTEGER,
                    storage_path TEXT,
                    created_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS analyses (
                    id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                    request_id TEXT,
                    model_used TEXT DEFAULT 'gemini-3.5-flash-lite',
                    status TEXT DEFAULT 'completed',
                    stage_timings TEXT DEFAULT '{}',
                    raw_validated_payload TEXT DEFAULT '{}',
                    error_message TEXT,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS requirements (
                    id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                    analysis_id TEXT,
                    code TEXT NOT NULL,
                    title TEXT NOT NULL,
                    description TEXT NOT NULL,
                    requirement_type TEXT DEFAULT 'functional',
                    classification TEXT NOT NULL,
                    priority TEXT DEFAULT 'medium',
                    confidence REAL DEFAULT 0.8,
                    reasoning TEXT DEFAULT '',
                    clarification TEXT DEFAULT '',
                    status TEXT DEFAULT 'open',
                    related_requirement_codes TEXT DEFAULT '[]',
                    conflict_pair_quote TEXT,
                    evidence_verified INTEGER DEFAULT 0,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS requirement_evidence (
                    id TEXT PRIMARY KEY,
                    requirement_id TEXT NOT NULL REFERENCES requirements(id) ON DELETE CASCADE,
                    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                    quote TEXT NOT NULL,
                    start_offset INTEGER,
                    end_offset INTEGER,
                    verified_in_source INTEGER DEFAULT 0,
                    verification_note TEXT DEFAULT '',
                    created_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS deliverables (
                    id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                    title TEXT NOT NULL,
                    description TEXT DEFAULT '',
                    category TEXT DEFAULT 'Frontend',
                    source_origin TEXT DEFAULT 'ai_suggested',
                    priority TEXT DEFAULT 'medium',
                    completed INTEGER DEFAULT 0,
                    related_requirement_code TEXT,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS client_questions (
                    id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                    question_text TEXT NOT NULL,
                    reason TEXT DEFAULT '',
                    related_requirement_code TEXT,
                    priority TEXT DEFAULT 'high',
                    expected_response_type TEXT DEFAULT 'decision',
                    status TEXT DEFAULT 'pending',
                    client_answer TEXT DEFAULT '',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS risks (
                    id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                    name TEXT NOT NULL,
                    category TEXT DEFAULT 'scope_expansion',
                    severity TEXT DEFAULT 'medium',
                    reason TEXT DEFAULT '',
                    potential_impact TEXT DEFAULT '',
                    recommended_action TEXT DEFAULT '',
                    related_requirement_code TEXT,
                    is_source_supported INTEGER DEFAULT 0,
                    status TEXT DEFAULT 'open',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS dependencies (
                    id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                    source_node TEXT NOT NULL,
                    target_node TEXT NOT NULL,
                    dependency_type TEXT DEFAULT 'technical',
                    origin TEXT DEFAULT 'ai_inferred',
                    explanation TEXT DEFAULT '',
                    is_blocker INTEGER DEFAULT 0,
                    created_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS brief_versions (
                    id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                    version_number INTEGER NOT NULL,
                    brief_snapshot TEXT NOT NULL,
                    requirements_snapshot TEXT DEFAULT '[]',
                    change_summary TEXT NOT NULL,
                    created_by_user_id TEXT,
                    created_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS chat_conversations (
                    id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                    owner_session_id TEXT NOT NULL,
                    title TEXT DEFAULT 'BriefReady Assistant',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS chat_messages (
                    id TEXT PRIMARY KEY,
                    conversation_id TEXT NOT NULL REFERENCES chat_conversations(id) ON DELETE CASCADE,
                    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                    role TEXT NOT NULL,
                    content TEXT NOT NULL,
                    proposed_action TEXT,
                    action_applied INTEGER DEFAULT 0,
                    created_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS project_activity (
                    id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                    owner_session_id TEXT NOT NULL,
                    event_type TEXT NOT NULL,
                    title TEXT NOT NULL,
                    detail TEXT DEFAULT '',
                    severity TEXT DEFAULT 'info',
                    is_read INTEGER DEFAULT 0,
                    created_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS client_share_links (
                    id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                    token_hash TEXT NOT NULL UNIQUE,
                    expires_at TEXT NOT NULL,
                    revoked_at TEXT,
                    created_by_user_id TEXT,
                    owner_session_id TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_client_share_links_project
                    ON client_share_links(project_id, created_at DESC);
                CREATE TABLE IF NOT EXISTS email_send_requests (
                    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                    idempotency_key TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'processing',
                    response_json TEXT DEFAULT '',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    PRIMARY KEY (project_id, idempotency_key)
                );
                CREATE TABLE IF NOT EXISTS project_decisions (
                    id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                    decision_type TEXT NOT NULL,
                    subject TEXT NOT NULL,
                    decision_text TEXT NOT NULL,
                    actor_name TEXT NOT NULL DEFAULT '',
                    actor_email TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_project_decisions_project
                    ON project_decisions(project_id, created_at DESC);
                CREATE TABLE IF NOT EXISTS users (
                    id TEXT PRIMARY KEY,
                    full_name TEXT DEFAULT '',
                    username TEXT DEFAULT '',
                    email TEXT UNIQUE NOT NULL,
                    pending_email TEXT DEFAULT '',
                    email_change_code_hash TEXT DEFAULT '',
                    email_change_expires_at TEXT DEFAULT '',
                    password_hash TEXT NOT NULL,
                    email_verified INTEGER DEFAULT 0,
                    verification_code_hash TEXT DEFAULT '',
                    verification_expires_at TEXT DEFAULT '',
                    reset_code_hash TEXT DEFAULT '',
                    reset_expires_at TEXT DEFAULT '',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                """
            )
            user_columns = {row[1] for row in conn.execute("PRAGMA table_info(users)").fetchall()}
            for column, definition in (
                ("username", "TEXT DEFAULT ''"),
                ("pending_email", "TEXT DEFAULT ''"),
                ("email_change_code_hash", "TEXT DEFAULT ''"),
                ("email_change_expires_at", "TEXT DEFAULT ''"),
            ):
                if column not in user_columns:
                    conn.execute(f"ALTER TABLE users ADD COLUMN {column} {definition}")
            conn.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_nocase ON users(username COLLATE NOCASE) WHERE username <> ''")

    def _assert_access(self, project: Dict[str, Any], actor: dict) -> None:
        owner_uid = project.get("user_id")
        if owner_uid:
            if actor.get("user_id") == owner_uid:
                return
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have access to this project.",
            )
        if project.get("owner_session_id") == actor.get("session_id"):
            return
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have access to this project.",
        )

    # ---- Project CRUD & Hydration ----

    def create_empty_project(self, name: str, category: str, summary: str, actor: dict, is_demo: bool = False) -> Dict[str, Any]:
        pid = _new_uuid()
        now = _utc_now()
        row = {
            "id": pid,
            "user_id": actor.get("user_id"),
            "owner_session_id": actor["session_id"],
            "name": name,
            "category": category,
            "summary": summary,
            "status": "draft",
            "is_demo": bool(is_demo),
            "completeness_score": 0,
            "completeness_explanation": "Project created. Run analysis to generate brief.",
            "completeness_breakdown": {},
            "brief_sections": [],
            "created_at": now,
            "updated_at": now,
        }
        if self.use_supabase:
            self._supabase.table("projects").insert(row).execute()
        else:
            with self._conn() as conn:
                conn.execute(
                    """INSERT INTO projects (id, user_id, owner_session_id, name, category, summary, status, is_demo,
                       completeness_score, completeness_explanation, completeness_breakdown, brief_sections, created_at, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        row["id"], row["user_id"], row["owner_session_id"], row["name"], row["category"],
                        row["summary"], row["status"], int(row["is_demo"]), row["completeness_score"],
                        row["completeness_explanation"], json.dumps(row["completeness_breakdown"]),
                        json.dumps(row["brief_sections"]), row["created_at"], row["updated_at"],
                    ),
                )
        return row

    def save_full_analysis(
        self,
        analysis: StructuredAnalysisOutput,
        actor: dict,
        category: str = "Web Application",
        additional_context: str = "",
        analysis_depth: str = "standard",
        source_type: str = "text",
        original_filename: Optional[str] = None,
        file_size_bytes: Optional[int] = None,
        is_demo: bool = False,
        model_used: str = "gemini-3.5-flash-lite",
    ) -> Dict[str, Any]:
        pid = _new_uuid()
        req_id = _new_uuid()
        ana_id = _new_uuid()
        now = _utc_now()

        project_row = {
            "id": pid,
            "user_id": actor.get("user_id"),
            "owner_session_id": actor["session_id"],
            "name": analysis.project_name,
            "category": category,
            "summary": analysis.project_summary,
            "status": "analyzed",
            "is_demo": bool(is_demo),
            "completeness_score": analysis.completeness.score,
            "completeness_explanation": analysis.completeness.explanation,
            "completeness_breakdown": analysis.completeness.model_dump(),
            "brief_sections": [s.model_dump() for s in analysis.brief_sections],
            "created_at": now,
            "updated_at": now,
        }

        request_row = {
            "id": req_id,
            "project_id": pid,
            "raw_text": analysis.original_request,
            "additional_context": additional_context,
            "analysis_depth": analysis_depth,
            "source_type": source_type,
            "original_filename": original_filename,
            "file_size_bytes": file_size_bytes,
            "storage_path": None,
            "created_at": now,
        }

        analysis_row = {
            "id": ana_id,
            "project_id": pid,
            "request_id": req_id,
            "model_used": model_used,
            "status": "completed",
            "stage_timings": analysis.stage_timings,
            "raw_validated_payload": analysis.model_dump(),
            "error_message": None,
            "created_at": now,
            "updated_at": now,
        }

        all_reqs = (
            analysis.requirements.confirmed
            + analysis.requirements.unclear
            + analysis.requirements.missing
            + analysis.requirements.assumption
            + analysis.requirements.contradictory
        )

        req_rows = []
        ev_rows = []
        for req in all_reqs:
            rid = _new_uuid()
            req_rows.append(
                {
                    "id": rid,
                    "project_id": pid,
                    "analysis_id": ana_id,
                    "code": req.code or req.id,
                    "title": req.title,
                    "description": req.description,
                    "requirement_type": req.requirement_type,
                    "classification": req.classification.value,
                    "priority": req.priority.value,
                    "confidence": req.confidence,
                    "reasoning": req.reasoning,
                    "clarification": req.clarification,
                    "status": req.status.value,
                    "related_requirement_codes": req.related_requirement_codes,
                    "conflict_pair_quote": req.conflict_pair_quote,
                    "evidence_verified": bool(req.evidence_verified),
                    "created_at": now,
                    "updated_at": now,
                }
            )
            for ev in req.evidence:
                ev_rows.append(
                    {
                        "id": _new_uuid(),
                        "requirement_id": rid,
                        "project_id": pid,
                        "quote": ev.quote,
                        "start_offset": ev.start_offset,
                        "end_offset": ev.end_offset,
                        "verified_in_source": bool(ev.verified_in_source),
                        "verification_note": ev.verification_note,
                        "created_at": now,
                    }
                )

        deliv_rows = [
            {
                "id": _new_uuid(),
                "project_id": pid,
                "title": d.title,
                "description": d.description,
                "category": d.category.value,
                "source_origin": d.source_origin.value,
                "priority": d.priority.value,
                "completed": bool(d.completed),
                "related_requirement_code": d.related_requirement_code,
                "created_at": now,
                "updated_at": now,
            }
            for d in analysis.deliverables
        ]

        q_rows = [
            {
                "id": _new_uuid(),
                "project_id": pid,
                "question_text": q.question_text,
                "reason": q.reason,
                "related_requirement_code": q.related_requirement_code,
                "priority": q.priority.value,
                "expected_response_type": q.expected_response_type,
                "status": q.status,
                "client_answer": q.client_answer,
                "created_at": now,
                "updated_at": now,
            }
            for q in analysis.client_questions
        ]

        risk_rows = [
            {
                "id": _new_uuid(),
                "project_id": pid,
                "name": r.name,
                "category": r.category,
                "severity": r.severity.value,
                "reason": r.reason,
                "potential_impact": r.potential_impact,
                "recommended_action": r.recommended_action,
                "related_requirement_code": r.related_requirement_code,
                "is_source_supported": bool(r.is_source_supported),
                "status": r.status,
                "created_at": now,
                "updated_at": now,
            }
            for r in analysis.risks
        ]

        dep_rows = [
            {
                "id": _new_uuid(),
                "project_id": pid,
                "source_node": dp.source_node,
                "target_node": dp.target_node,
                "dependency_type": dp.dependency_type.value,
                "origin": dp.origin.value,
                "explanation": dp.explanation,
                "is_blocker": bool(dp.is_blocker),
                "created_at": now,
            }
            for dp in analysis.dependencies
        ]

        version_row = {
            "id": _new_uuid(),
            "project_id": pid,
            "version_number": 1,
            "brief_snapshot": [s.model_dump() for s in analysis.brief_sections],
            "requirements_snapshot": req_rows,
            "change_summary": "Initial AI-generated evidence-grounded brief (v1)" if not is_demo else "Live Demo baseline brief (v1)",
            "created_by_user_id": actor.get("user_id"),
            "created_at": now,
        }

        activity_row = {
            "id": _new_uuid(),
            "project_id": pid,
            "owner_session_id": actor["session_id"],
            "event_type": "analysis_completed",
            "title": f"Analysis completed for {analysis.project_name}",
            "detail": f"Extracted {len(req_rows)} requirements, {len(q_rows)} client questions, and {len(risk_rows)} risks.",
            "severity": "success" if len(analysis.requirements.contradictory) == 0 else "warning",
            "is_read": False,
            "created_at": now,
        }

        if self.use_supabase:
            self._supabase.table("projects").insert(project_row).execute()
            self._supabase.table("project_requests").insert(request_row).execute()
            self._supabase.table("analyses").insert(analysis_row).execute()
            if req_rows:
                self._supabase.table("requirements").insert(req_rows).execute()
            if ev_rows:
                self._supabase.table("requirement_evidence").insert(ev_rows).execute()
            if deliv_rows:
                self._supabase.table("deliverables").insert(deliv_rows).execute()
            if q_rows:
                self._supabase.table("client_questions").insert(q_rows).execute()
            if risk_rows:
                self._supabase.table("risks").insert(risk_rows).execute()
            if dep_rows:
                self._supabase.table("dependencies").insert(dep_rows).execute()
            self._supabase.table("brief_versions").insert(version_row).execute()
            self._supabase.table("project_activity").insert(activity_row).execute()
        else:
            with self._conn() as conn:
                conn.execute(
                    """INSERT INTO projects (id, user_id, owner_session_id, name, category, summary, status, is_demo,
                       completeness_score, completeness_explanation, completeness_breakdown, brief_sections, created_at, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        project_row["id"], project_row["user_id"], project_row["owner_session_id"],
                        project_row["name"], project_row["category"], project_row["summary"],
                        project_row["status"], int(project_row["is_demo"]), project_row["completeness_score"],
                        project_row["completeness_explanation"], json.dumps(project_row["completeness_breakdown"]),
                        json.dumps(project_row["brief_sections"]), project_row["created_at"], project_row["updated_at"],
                    ),
                )
                conn.execute(
                    """INSERT INTO project_requests (id, project_id, raw_text, additional_context, analysis_depth,
                       source_type, original_filename, file_size_bytes, storage_path, created_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        request_row["id"], pid, request_row["raw_text"], request_row["additional_context"],
                        request_row["analysis_depth"], request_row["source_type"], request_row["original_filename"],
                        request_row["file_size_bytes"], request_row["storage_path"], now,
                    ),
                )
                conn.execute(
                    """INSERT INTO analyses (id, project_id, request_id, model_used, status, stage_timings,
                       raw_validated_payload, error_message, created_at, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        ana_id, pid, req_id, model_used, "completed",
                        json.dumps(analysis_row["stage_timings"]),
                        json.dumps(analysis_row["raw_validated_payload"]), None, now, now,
                    ),
                )
                for r in req_rows:
                    conn.execute(
                        """INSERT INTO requirements (id, project_id, analysis_id, code, title, description,
                           requirement_type, classification, priority, confidence, reasoning, clarification,
                           status, related_requirement_codes, conflict_pair_quote, evidence_verified, created_at, updated_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        (
                            r["id"], pid, ana_id, r["code"], r["title"], r["description"], r["requirement_type"],
                            r["classification"], r["priority"], r["confidence"], r["reasoning"], r["clarification"],
                            r["status"], json.dumps(r["related_requirement_codes"]), r["conflict_pair_quote"],
                            int(r["evidence_verified"]), now, now,
                        ),
                    )
                for ev in ev_rows:
                    conn.execute(
                        """INSERT INTO requirement_evidence (id, requirement_id, project_id, quote, start_offset,
                           end_offset, verified_in_source, verification_note, created_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        (
                            ev["id"], ev["requirement_id"], pid, ev["quote"], ev["start_offset"],
                            ev["end_offset"], int(ev["verified_in_source"]), ev["verification_note"], now,
                        ),
                    )
                for d in deliv_rows:
                    conn.execute(
                        """INSERT INTO deliverables (id, project_id, title, description, category, source_origin,
                           priority, completed, related_requirement_code, created_at, updated_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        (
                            d["id"], pid, d["title"], d["description"], d["category"], d["source_origin"],
                            d["priority"], int(d["completed"]), d["related_requirement_code"], now, now,
                        ),
                    )
                for q in q_rows:
                    conn.execute(
                        """INSERT INTO client_questions (id, project_id, question_text, reason, related_requirement_code,
                           priority, expected_response_type, status, client_answer, created_at, updated_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        (
                            q["id"], pid, q["question_text"], q["reason"], q["related_requirement_code"],
                            q["priority"], q["expected_response_type"], q["status"], q["client_answer"], now, now,
                        ),
                    )
                for rk in risk_rows:
                    conn.execute(
                        """INSERT INTO risks (id, project_id, name, category, severity, reason, potential_impact,
                           recommended_action, related_requirement_code, is_source_supported, status, created_at, updated_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        (
                            rk["id"], pid, rk["name"], rk["category"], rk["severity"], rk["reason"],
                            rk["potential_impact"], rk["recommended_action"], rk["related_requirement_code"],
                            int(rk["is_source_supported"]), rk["status"], now, now,
                        ),
                    )
                for dp in dep_rows:
                    conn.execute(
                        """INSERT INTO dependencies (id, project_id, source_node, target_node, dependency_type,
                           origin, explanation, is_blocker, created_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        (
                            dp["id"], pid, dp["source_node"], dp["target_node"], dp["dependency_type"],
                            dp["origin"], dp["explanation"], int(dp["is_blocker"]), now,
                        ),
                    )
                conn.execute(
                    """INSERT INTO brief_versions (id, project_id, version_number, brief_snapshot,
                       requirements_snapshot, change_summary, created_by_user_id, created_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        version_row["id"], pid, 1, json.dumps(version_row["brief_snapshot"]),
                        json.dumps(version_row["requirements_snapshot"]), version_row["change_summary"],
                        actor.get("user_id"), now,
                    ),
                )
                conn.execute(
                    """INSERT INTO project_activity (id, project_id, owner_session_id, event_type, title, detail, severity, is_read, created_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        activity_row["id"], pid, actor["session_id"], activity_row["event_type"],
                        activity_row["title"], activity_row["detail"], activity_row["severity"], 0, now,
                    ),
                )

        return self.get_project_detail(pid, actor)

    def _parse_project_row(self, row: Any) -> Dict[str, Any]:
        d = dict(row)
        for field, default in (("completeness_breakdown", {}), ("brief_sections", [])):
            if isinstance(d.get(field), str):
                try:
                    d[field] = json.loads(d[field])
                except Exception:
                    d[field] = default
        d["is_demo"] = bool(d.get("is_demo"))
        return d

    def _enrich_projects_summary(self, projects: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        if not projects:
            return projects
        if not self.use_supabase:
            pids = [p["id"] for p in projects]
            placeholders = ",".join("?" for _ in pids)
            with self._conn() as conn:
                q_rows = conn.execute(
                    f"SELECT project_id, COUNT(*) AS cnt FROM client_questions WHERE project_id IN ({placeholders}) AND status != 'answered' GROUP BY project_id",
                    pids,
                ).fetchall()
                r_rows = conn.execute(
                    f"SELECT project_id, severity FROM risks WHERE project_id IN ({placeholders}) AND status != 'mitigated'",
                    pids,
                ).fetchall()
            q_map = {r["project_id"]: r["cnt"] for r in q_rows}
            sev_rank = {"critical": 4, "high": 3, "medium": 2, "low": 1}
            r_map: Dict[str, str] = {}
            for r in r_rows:
                cur = r_map.get(r["project_id"], "low")
                if sev_rank.get(r["severity"], 0) > sev_rank.get(cur, 0):
                    r_map[r["project_id"]] = r["severity"]
            for p in projects:
                p["unresolved_questions_count"] = int(q_map.get(p["id"], 0))
                p["risk_level"] = r_map.get(p["id"], "low" if p.get("completeness_score", 0) >= 75 else "medium")
        else:
            pids = [p["id"] for p in projects]
            q_map: Dict[str, int] = {}
            r_map: Dict[str, str] = {}
            sev_rank = {"critical": 4, "high": 3, "medium": 2, "low": 1}
            try:
                q_rows = (
                    self._supabase.table("client_questions")
                    .select("project_id,status")
                    .in_("project_id", pids)
                    .execute()
                    .data
                    or []
                )
                for q in q_rows:
                    if q.get("status") not in ("answered", "dismissed"):
                        pid = str(q.get("project_id") or "")
                        q_map[pid] = q_map.get(pid, 0) + 1
                r_rows = (
                    self._supabase.table("risks")
                    .select("project_id,severity,status")
                    .in_("project_id", pids)
                    .execute()
                    .data
                    or []
                )
                for r in r_rows:
                    if r.get("status") == "mitigated":
                        continue
                    pid = str(r.get("project_id") or "")
                    sev = str(r.get("severity") or "low").lower()
                    cur = r_map.get(pid, "low")
                    if sev_rank.get(sev, 0) > sev_rank.get(cur, 0):
                        r_map[pid] = sev
            except Exception as exc:
                logger.warning("Supabase summary enrichment fallback used: %s", exc)
            for p in projects:
                p["unresolved_questions_count"] = int(q_map.get(p["id"], 0))
                p["risk_level"] = r_map.get(p["id"], "low" if p.get("completeness_score", 0) >= 75 else "medium")
        return projects

    def list_projects(self, actor: dict) -> List[Dict[str, Any]]:
        if self.use_supabase:
            query = self._supabase.table("projects").select("*").order("updated_at", desc=True)
            rows = query.execute().data or []
            visible = [
                r for r in rows
                if not r.get("is_demo")
                and (
                    (bool(r.get("user_id")) and actor.get("user_id") == r.get("user_id"))
                    or (not r.get("user_id") and r.get("owner_session_id") == actor["session_id"])
                )
            ]
            return self._enrich_projects_summary(visible)

        with self._conn() as conn:
            if actor.get("user_id"):
                rows = conn.execute(
                    """SELECT * FROM projects
                       WHERE is_demo = 0
                         AND (user_id = ? OR (user_id IS NULL AND owner_session_id = ?))
                       ORDER BY updated_at DESC""",
                    (actor["user_id"], actor["session_id"]),
                ).fetchall()
            else:
                rows = conn.execute(
                    """SELECT * FROM projects WHERE is_demo = 0 AND owner_session_id = ?
                       ORDER BY updated_at DESC""",
                    (actor["session_id"],),
                ).fetchall()
            return self._enrich_projects_summary([self._parse_project_row(r) for r in rows])

    def get_project_raw(self, project_id: str, actor: dict) -> Dict[str, Any]:
        if self.use_supabase:
            res = self._supabase.table("projects").select("*").eq("id", project_id).execute()
            if not res.data:
                raise HTTPException(status_code=404, detail="Project not found.")
            proj = res.data[0]
        else:
            with self._conn() as conn:
                row = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
                if not row:
                    raise HTTPException(status_code=404, detail="Project not found.")
                proj = self._parse_project_row(row)

        self._assert_access(proj, actor)
        return proj

    def get_project_detail(self, project_id: str, actor: dict) -> Dict[str, Any]:
        proj = self.get_project_raw(project_id, actor)
        if self.use_supabase:
            req_meta = (
                self._supabase.table("project_requests").select("*").eq("project_id", project_id)
                .order("created_at", desc=True).limit(1).execute().data
            )
            ana = (
                self._supabase.table("analyses").select("*").eq("project_id", project_id)
                .order("created_at", desc=True).limit(1).execute().data
            )
            reqs = self._supabase.table("requirements").select("*").eq("project_id", project_id).order("code").execute().data or []
            evs = self._supabase.table("requirement_evidence").select("*").eq("project_id", project_id).execute().data or []
            delivs = self._supabase.table("deliverables").select("*").eq("project_id", project_id).execute().data or []
            qs = self._supabase.table("client_questions").select("*").eq("project_id", project_id).execute().data or []
            risks = self._supabase.table("risks").select("*").eq("project_id", project_id).execute().data or []
            deps = self._supabase.table("dependencies").select("*").eq("project_id", project_id).execute().data or []
            vers = (
                self._supabase.table("brief_versions").select("*").eq("project_id", project_id)
                .order("version_number", desc=True).execute().data or []
            )
            acts = (
                self._supabase.table("project_activity").select("*").eq("project_id", project_id)
                .order("created_at", desc=True).limit(60).execute().data or []
            )
        else:
            with self._conn() as conn:
                req_meta_rows = conn.execute(
                    "SELECT * FROM project_requests WHERE project_id = ? ORDER BY created_at DESC LIMIT 1", (project_id,)
                ).fetchall()
                req_meta = [dict(r) for r in req_meta_rows]
                ana_rows = conn.execute(
                    "SELECT * FROM analyses WHERE project_id = ? ORDER BY created_at DESC LIMIT 1", (project_id,)
                ).fetchall()
                ana = [dict(r) for r in ana_rows]
                for a in ana:
                    for k in ("stage_timings", "raw_validated_payload"):
                        if isinstance(a.get(k), str):
                            a[k] = json.loads(a[k])
                reqs = [dict(r) for r in conn.execute("SELECT * FROM requirements WHERE project_id = ? ORDER BY code", (project_id,)).fetchall()]
                for r in reqs:
                    if isinstance(r.get("related_requirement_codes"), str):
                        r["related_requirement_codes"] = json.loads(r["related_requirement_codes"])
                    r["evidence_verified"] = bool(r.get("evidence_verified"))
                evs = [dict(r) for r in conn.execute("SELECT * FROM requirement_evidence WHERE project_id = ?", (project_id,)).fetchall()]
                for e in evs:
                    e["verified_in_source"] = bool(e.get("verified_in_source"))
                delivs = [dict(r) for r in conn.execute("SELECT * FROM deliverables WHERE project_id = ?", (project_id,)).fetchall()]
                for d in delivs:
                    d["completed"] = bool(d.get("completed"))
                qs = [dict(r) for r in conn.execute("SELECT * FROM client_questions WHERE project_id = ?", (project_id,)).fetchall()]
                risks = [dict(r) for r in conn.execute("SELECT * FROM risks WHERE project_id = ?", (project_id,)).fetchall()]
                for rk in risks:
                    rk["is_source_supported"] = bool(rk.get("is_source_supported"))
                deps = [dict(r) for r in conn.execute("SELECT * FROM dependencies WHERE project_id = ?", (project_id,)).fetchall()]
                for dp in deps:
                    dp["is_blocker"] = bool(dp.get("is_blocker"))
                vers = [
                    dict(r) for r in conn.execute(
                        "SELECT * FROM brief_versions WHERE project_id = ? ORDER BY version_number DESC", (project_id,)
                    ).fetchall()
                ]
                for v in vers:
                    for k in ("brief_snapshot", "requirements_snapshot"):
                        if isinstance(v.get(k), str):
                            v[k] = json.loads(v[k])
                acts = [
                    dict(r)
                    for r in conn.execute(
                        "SELECT * FROM project_activity WHERE project_id = ? ORDER BY created_at DESC LIMIT 60",
                        (project_id,),
                    ).fetchall()
                ]
                for a in acts:
                    a["is_read"] = bool(a.get("is_read"))

        ev_by_req: Dict[str, List[Dict[str, Any]]] = {}
        for e in evs:
            ev_by_req.setdefault(e["requirement_id"], []).append(e)
        for r in reqs:
            r["evidence"] = ev_by_req.get(r["id"], [])

        latest_ana = ana[0] if ana else None
        raw_payload = (latest_ana or {}).get("raw_validated_payload") or {}
        agent_council = raw_payload.get("agent_council")
        if not agent_council:
            agent_council = self._compute_agent_council_from_rows(proj, reqs, delivs, qs, risks, deps, (latest_ana or {}).get("stage_timings") or {})

        collab_raw = (proj.get("completeness_breakdown") or {}).get("collaboration") or {}
        collab_state = self._merge_collab_defaults(collab_raw, qs)
        blueprint_raw = (proj.get("completeness_breakdown") or {}).get("blueprint")
        return {
            "project": proj,
            "original_request": req_meta[0] if req_meta else None,
            "latest_analysis": latest_ana,
            "requirements": reqs,
            "deliverables": delivs,
            "client_questions": qs,
            "risks": risks,
            "dependencies": deps,
            "versions": vers,
            "agent_council": agent_council,
            "activity": acts,
            "collaboration": collab_state,
            "blueprint": blueprint_raw if isinstance(blueprint_raw, dict) else None,
        }

    def _merge_collab_defaults(self, raw: Dict[str, Any], qs: Optional[List[Dict[str, Any]]] = None) -> Dict[str, Any]:
        merged = {
            "client_email": str(raw.get("client_email") or ""),
            "client_name": str(raw.get("client_name") or ""),
            "reminder_hours": int(raw.get("reminder_hours") or 48),
            "auto_followup_enabled": bool(raw.get("auto_followup_enabled", True)),
            "last_sent_at": raw.get("last_sent_at"),
            "next_followup_at": raw.get("next_followup_at"),
            "followup_count": int(raw.get("followup_count") or 0),
            "email_history": list(raw.get("email_history") or []),
            "approved_requirement_codes": list(raw.get("approved_requirement_codes") or []),
            "approved_by_client_at": raw.get("approved_by_client_at"),
            "client_approval_note": str(raw.get("client_approval_note") or ""),
            "scope_baselines": list(raw.get("scope_baselines") or []),
        }
        next_at = merged.get("next_followup_at")
        open_q = any(q.get("status") != "answered" for q in (qs or []))
        followup_due = False
        if merged["auto_followup_enabled"] and next_at and open_q:
            try:
                followup_due = datetime.now(timezone.utc) >= datetime.fromisoformat(str(next_at).replace("Z", "+00:00"))
            except Exception:
                followup_due = False
        merged["followup_due"] = followup_due
        return merged

    def _compute_agent_council_from_rows(
        self,
        proj: Dict[str, Any],
        reqs: List[Dict[str, Any]],
        delivs: List[Dict[str, Any]],
        qs: List[Dict[str, Any]],
        risks: List[Dict[str, Any]],
        deps: List[Dict[str, Any]],
        timings: Dict[str, float],
    ) -> List[Dict[str, Any]]:
        req_items = [
            RequirementItem(
                id=r["code"],
                code=r["code"],
                title=r["title"],
                description=r["description"],
                requirement_type=r.get("requirement_type", "functional"),
                classification=RequirementClassification(r["classification"]),
                evidence=[
                    EvidenceItem(
                        quote=e["quote"],
                        start_offset=e.get("start_offset"),
                        end_offset=e.get("end_offset"),
                        verified_in_source=bool(e.get("verified_in_source")),
                        verification_note=e.get("verification_note", ""),
                    )
                    for e in r.get("evidence", [])
                ],
                reasoning=r.get("reasoning") or "No reasoning recorded.",
                priority=r.get("priority", "medium"),
                confidence=float(r.get("confidence", 0.8)),
                clarification=r.get("clarification") or "",
                status=RequirementStatus(r.get("status", "open")),
                evidence_verified=bool(r.get("evidence_verified")),
            )
            for r in reqs
        ]
        bucket = RequirementsBucket(
            confirmed=[r for r in req_items if r.classification == RequirementClassification.CONFIRMED],
            unclear=[r for r in req_items if r.classification == RequirementClassification.UNCLEAR],
            missing=[r for r in req_items if r.classification == RequirementClassification.MISSING],
            contradictory=[r for r in req_items if r.classification == RequirementClassification.CONTRADICTORY],
        )
        deliv_items = [
            DeliverableItem(**{k: d[k] for k in ("id", "title", "description", "category", "source_origin", "priority", "completed", "related_requirement_code") if k in d})
            for d in delivs
        ]
        q_items = [
            ClientQuestionItem(**{k: q[k] for k in ("id", "question_text", "reason", "related_requirement_code", "priority", "expected_response_type", "status", "client_answer") if k in q})
            for q in qs
        ]
        r_items = [
            RiskItem(**{k: rk[k] for k in ("id", "name", "category", "severity", "reason", "potential_impact", "recommended_action", "related_requirement_code", "is_source_supported", "status") if k in rk})
            for rk in risks
        ]
        d_items = [
            DependencyItem(**{k: dp[k] for k in ("id", "source_node", "target_node", "dependency_type", "origin", "explanation", "is_blocker") if k in dp})
            for dp in deps
        ]
        bd = proj.get("completeness_breakdown") or {}
        if isinstance(bd, dict) and bd.get("categories"):
            comp = CompletenessReport(**bd)
        else:
            comp = compute_completeness_report(bucket, deliv_items, q_items, r_items, d_items)
        return [m.model_dump() for m in build_agent_council_report(bucket, deliv_items, d_items, r_items, q_items, comp, timings)]

    def update_project(self, project_id: str, actor: dict, updates: Dict[str, Any]) -> Dict[str, Any]:
        proj = self.get_project_raw(project_id, actor)
        if proj.get("is_demo") and proj.get("owner_session_id") != actor["session_id"]:
            raise HTTPException(status_code=403, detail="Shared demo baseline cannot be modified.")
        clean = {k: v for k, v in updates.items() if v is not None}
        if not clean:
            return proj
        clean["updated_at"] = _utc_now()
        if self.use_supabase:
            self._supabase.table("projects").update(clean).eq("id", project_id).execute()
        else:
            set_clause = ", ".join(f"{k} = ?" for k in clean.keys())
            with self._conn() as conn:
                conn.execute(f"UPDATE projects SET {set_clause} WHERE id = ?", (*clean.values(), project_id))
        return self.get_project_raw(project_id, actor)

    def duplicate_project(self, project_id: str, actor: dict) -> Dict[str, Any]:
        detail = self.get_project_detail(project_id, actor)
        src_proj = detail["project"]
        new_pid = _new_uuid()
        now = _utc_now()
        new_name = f"{src_proj['name']} (Copy)"[:160]
        if not self.use_supabase:
            with self._conn() as conn:
                conn.execute(
                    """INSERT INTO projects (id, user_id, owner_session_id, name, category, summary, status, is_demo,
                       completeness_score, completeness_explanation, completeness_breakdown, brief_sections, created_at, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        new_pid, actor.get("user_id"), actor["session_id"], new_name, src_proj["category"],
                        src_proj.get("summary", ""), "analyzed" if src_proj.get("status") == "archived" else src_proj.get("status", "analyzed"),
                        0, src_proj.get("completeness_score", 0), src_proj.get("completeness_explanation", ""),
                        json.dumps(src_proj.get("completeness_breakdown", {})), json.dumps(src_proj.get("brief_sections", [])),
                        now, now,
                    ),
                )
                orig = detail.get("original_request")
                if orig:
                    conn.execute(
                        """INSERT INTO project_requests (id, project_id, raw_text, additional_context, analysis_depth,
                           source_type, original_filename, file_size_bytes, storage_path, created_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        (
                            _new_uuid(), new_pid, orig["raw_text"], orig.get("additional_context", ""),
                            orig.get("analysis_depth", "standard"), orig.get("source_type", "text"),
                            orig.get("original_filename"), orig.get("file_size_bytes"), orig.get("storage_path"), now,
                        ),
                    )
                for r in detail["requirements"]:
                    new_rid = _new_uuid()
                    conn.execute(
                        """INSERT INTO requirements (id, project_id, analysis_id, code, title, description,
                           requirement_type, classification, priority, confidence, reasoning, clarification,
                           status, related_requirement_codes, conflict_pair_quote, evidence_verified, created_at, updated_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        (
                            new_rid, new_pid, None, r["code"], r["title"], r["description"],
                            r.get("requirement_type", "functional"), r["classification"], r.get("priority", "medium"),
                            r.get("confidence", 0.8), r.get("reasoning", ""), r.get("clarification", ""),
                            r.get("status", "open"), json.dumps(r.get("related_requirement_codes", [])),
                            r.get("conflict_pair_quote"), int(bool(r.get("evidence_verified"))), now, now,
                        ),
                    )
                    for ev in r.get("evidence", []):
                        conn.execute(
                            """INSERT INTO requirement_evidence (id, requirement_id, project_id, quote,
                               start_offset, end_offset, verified_in_source, verification_note, created_at)
                               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                            (
                                _new_uuid(), new_rid, new_pid, ev["quote"], ev.get("start_offset"),
                                ev.get("end_offset"), int(bool(ev.get("verified_in_source"))),
                                ev.get("verification_note", ""), now,
                            ),
                        )
                for d in detail["deliverables"]:
                    conn.execute(
                        """INSERT INTO deliverables (id, project_id, title, description, category, source_origin,
                           priority, completed, related_requirement_code, created_at, updated_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        (
                            _new_uuid(), new_pid, d["title"], d.get("description", ""), d.get("category", "Frontend"),
                            d.get("source_origin", "ai_suggested"), d.get("priority", "medium"),
                            int(bool(d.get("completed"))), d.get("related_requirement_code"), now, now,
                        ),
                    )
                for q in detail["client_questions"]:
                    conn.execute(
                        """INSERT INTO client_questions (id, project_id, question_text, reason, related_requirement_code,
                           priority, expected_response_type, status, client_answer, created_at, updated_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        (
                            _new_uuid(), new_pid, q["question_text"], q.get("reason", ""),
                            q.get("related_requirement_code"), q.get("priority", "high"),
                            q.get("expected_response_type", "decision"), q.get("status", "pending"),
                            q.get("client_answer", ""), now, now,
                        ),
                    )
                for rk in detail["risks"]:
                    conn.execute(
                        """INSERT INTO risks (id, project_id, name, category, severity, reason, potential_impact,
                           recommended_action, related_requirement_code, is_source_supported, status, created_at, updated_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        (
                            _new_uuid(), new_pid, rk["name"], rk.get("category", "scope_expansion"),
                            rk.get("severity", "medium"), rk.get("reason", ""), rk.get("potential_impact", ""),
                            rk.get("recommended_action", ""), rk.get("related_requirement_code"),
                            int(bool(rk.get("is_source_supported"))), rk.get("status", "open"), now, now,
                        ),
                    )
                for dp in detail["dependencies"]:
                    conn.execute(
                        """INSERT INTO dependencies (id, project_id, source_node, target_node, dependency_type,
                           origin, explanation, is_blocker, created_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        (
                            _new_uuid(), new_pid, dp["source_node"], dp["target_node"],
                            dp.get("dependency_type", "technical"), dp.get("origin", "ai_inferred"),
                            dp.get("explanation", ""), int(bool(dp.get("is_blocker"))), now,
                        ),
                    )
        else:
            self._supabase.table("projects").insert({
                "id": new_pid, "user_id": actor.get("user_id"), "owner_session_id": actor["session_id"],
                "name": new_name, "category": src_proj["category"], "summary": src_proj.get("summary", ""),
                "status": "analyzed", "is_demo": False,
                "completeness_score": src_proj.get("completeness_score", 0),
                "completeness_explanation": src_proj.get("completeness_explanation", ""),
                "completeness_breakdown": src_proj.get("completeness_breakdown", {}),
                "brief_sections": src_proj.get("brief_sections", []),
                "created_at": now, "updated_at": now,
            }).execute()
        self.add_activity(new_pid, actor, "project_duplicated", f"Duplicated project from {src_proj['name']}", new_name)
        return self.get_project_detail(new_pid, actor)

    def delete_project(self, project_id: str, actor: dict) -> None:
        proj = self.get_project_raw(project_id, actor)
        if proj.get("is_demo") and proj.get("owner_session_id") != actor["session_id"]:
            raise HTTPException(status_code=403, detail="Shared demo baseline cannot be deleted.")
        if self.use_supabase:
            self._supabase.table("projects").delete().eq("id", project_id).execute()
        else:
            with self._conn() as conn:
                conn.execute("DELETE FROM projects WHERE id = ?", (project_id,))

    def get_analysis(self, analysis_id: str, actor: dict) -> Dict[str, Any]:
        if self.use_supabase:
            res = self._supabase.table("analyses").select("*").eq("id", analysis_id).execute()
            if not res.data:
                raise HTTPException(status_code=404, detail="Analysis not found.")
            ana = res.data[0]
        else:
            with self._conn() as conn:
                row = conn.execute("SELECT * FROM analyses WHERE id = ?", (analysis_id,)).fetchone()
                if not row:
                    raise HTTPException(status_code=404, detail="Analysis not found.")
                ana = dict(row)
                for k in ("stage_timings", "raw_validated_payload"):
                    if isinstance(ana.get(k), str):
                        ana[k] = json.loads(ana[k])
        self.get_project_raw(ana["project_id"], actor)
        return ana

    def _recompute_project_completeness(self, project_id: str, actor: dict) -> None:
        detail = self.get_project_detail(project_id, actor)
        reqs = []
        for r in detail["requirements"]:
            reqs.append(
                RequirementItem(
                    id=r["code"],
                    code=r["code"],
                    title=r["title"],
                    description=r["description"],
                    requirement_type=r["requirement_type"],
                    classification=RequirementClassification(r["classification"]),
                    evidence=[],
                    reasoning=r["reasoning"] or "No reasoning recorded.",
                    priority=r["priority"],
                    confidence=r["confidence"],
                    clarification=r["clarification"] or "",
                    status=RequirementStatus(r["status"]),
                    evidence_verified=bool(r["evidence_verified"]),
                )
            )
        bucket = RequirementsBucket(
            confirmed=[r for r in reqs if r.classification == RequirementClassification.CONFIRMED],
            unclear=[r for r in reqs if r.classification == RequirementClassification.UNCLEAR],
            missing=[r for r in reqs if r.classification == RequirementClassification.MISSING],
            contradictory=[r for r in reqs if r.classification == RequirementClassification.CONTRADICTORY],
        )
        delivs = [DeliverableItem(**{k: d[k] for k in ("id", "title", "description", "category", "source_origin", "priority", "completed", "related_requirement_code") if k in d}) for d in detail["deliverables"]]
        qs = [ClientQuestionItem(**{k: q[k] for k in ("id", "question_text", "reason", "related_requirement_code", "priority", "expected_response_type", "status", "client_answer") if k in q}) for q in detail["client_questions"]]
        rks = [RiskItem(**{k: rk[k] for k in ("id", "name", "category", "severity", "reason", "potential_impact", "recommended_action", "related_requirement_code", "is_source_supported", "status") if k in rk}) for rk in detail["risks"]]
        deps = [DependencyItem(**{k: dp[k] for k in ("id", "source_node", "target_node", "dependency_type", "origin", "explanation", "is_blocker") if k in dp}) for dp in detail.get("dependencies", [])]

        report = compute_completeness_report(bucket, delivs, qs, rks, deps)
        breakdown = report.model_dump()
        existing_bd = detail["project"].get("completeness_breakdown") or {}
        for preserved_key in ("collaboration", "blueprint", "share_links", "decision_history"):
            val = existing_bd.get(preserved_key)
            if val is not None:
                breakdown[preserved_key] = val
        now = _utc_now()
        if self.use_supabase:
            self._supabase.table("projects").update(
                {
                    "completeness_score": report.score,
                    "completeness_explanation": report.explanation,
                    "completeness_breakdown": breakdown,
                    "updated_at": now,
                }
            ).eq("id", project_id).execute()
        else:
            with self._conn() as conn:
                conn.execute(
                    """UPDATE projects SET completeness_score = ?, completeness_explanation = ?,
                       completeness_breakdown = ?, updated_at = ? WHERE id = ?""",
                    (report.score, report.explanation, json.dumps(breakdown), now, project_id),
                )

    def add_activity(self, project_id: str, actor: dict, event_type: str, title: str, detail: str = "", severity: str = "info") -> None:
        row = {
            "id": _new_uuid(),
            "project_id": project_id,
            "owner_session_id": actor["session_id"],
            "event_type": event_type,
            "title": title,
            "detail": detail,
            "severity": severity,
            "is_read": False,
            "created_at": _utc_now(),
        }
        if self.use_supabase:
            self._supabase.table("project_activity").insert(row).execute()
        else:
            with self._conn() as conn:
                conn.execute(
                    """INSERT INTO project_activity (id, project_id, owner_session_id, event_type, title, detail, severity, is_read, created_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (row["id"], project_id, actor["session_id"], event_type, title, detail, severity, 0, row["created_at"]),
                )

    def list_notifications(self, actor: dict) -> List[Dict[str, Any]]:
        if self.use_supabase:
            rows = (
                self._supabase.table("project_activity").select("*")
                .eq("owner_session_id", actor["session_id"]).order("created_at", desc=True).limit(40).execute().data or []
            )
            return rows
        with self._conn() as conn:
            rows = conn.execute(
                "SELECT * FROM project_activity WHERE owner_session_id = ? ORDER BY created_at DESC LIMIT 40",
                (actor["session_id"],),
            ).fetchall()
            result = []
            for r in rows:
                d = dict(r)
                d["is_read"] = bool(d.get("is_read"))
                result.append(d)
            return result

    # ---- Requirements Mutations ----

    def list_requirements(self, project_id: str, actor: dict) -> List[Dict[str, Any]]:
        return self.get_project_detail(project_id, actor)["requirements"]

    def create_requirement(self, project_id: str, actor: dict, data: Dict[str, Any]) -> Dict[str, Any]:
        self.get_project_raw(project_id, actor)
        existing = self.list_requirements(project_id, actor)
        code = f"REQ-{len(existing) + 1:03d}"
        rid = _new_uuid()
        now = _utc_now()
        quote = data.get("evidence_quote")
        row = {
            "id": rid,
            "project_id": project_id,
            "analysis_id": None,
            "code": code,
            "title": data["title"],
            "description": data["description"],
            "requirement_type": data.get("requirement_type", "functional"),
            "classification": data["classification"],
            "priority": data.get("priority", "medium"),
            "confidence": 1.0,
            "reasoning": data.get("reasoning", "Added manually."),
            "clarification": data.get("clarification", ""),
            "status": "open",
            "related_requirement_codes": [],
            "conflict_pair_quote": None,
            "evidence_verified": bool(quote),
            "created_at": now,
            "updated_at": now,
        }
        if self.use_supabase:
            self._supabase.table("requirements").insert(row).execute()
            if quote:
                self._supabase.table("requirement_evidence").insert(
                    {
                        "id": _new_uuid(),
                        "requirement_id": rid,
                        "project_id": project_id,
                        "quote": quote,
                        "verified_in_source": True,
                        "verification_note": "User-supplied evidence.",
                        "created_at": now,
                    }
                ).execute()
        else:
            with self._conn() as conn:
                conn.execute(
                    """INSERT INTO requirements (id, project_id, analysis_id, code, title, description, requirement_type,
                       classification, priority, confidence, reasoning, clarification, status, related_requirement_codes,
                       conflict_pair_quote, evidence_verified, created_at, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        rid, project_id, None, code, row["title"], row["description"], row["requirement_type"],
                        row["classification"], row["priority"], row["confidence"], row["reasoning"],
                        row["clarification"], row["status"], "[]", None, int(row["evidence_verified"]), now, now,
                    ),
                )
                if quote:
                    conn.execute(
                        """INSERT INTO requirement_evidence (id, requirement_id, project_id, quote, verified_in_source, verification_note, created_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?)""",
                        (_new_uuid(), rid, project_id, quote, 1, "User-supplied evidence.", now),
                    )
        self._recompute_project_completeness(project_id, actor)
        self.add_activity(project_id, actor, "requirement_added", f"Added requirement {code}", row["title"])
        reqs = self.list_requirements(project_id, actor)
        return next(r for r in reqs if r["id"] == rid)

    def update_requirement(self, requirement_id: str, actor: dict, updates: Dict[str, Any]) -> Dict[str, Any]:
        if self.use_supabase:
            res = self._supabase.table("requirements").select("*").eq("id", requirement_id).execute()
            if not res.data:
                raise HTTPException(status_code=404, detail="Requirement not found.")
            req = res.data[0]
        else:
            with self._conn() as conn:
                row = conn.execute("SELECT * FROM requirements WHERE id = ?", (requirement_id,)).fetchone()
                if not row:
                    raise HTTPException(status_code=404, detail="Requirement not found.")
                req = dict(row)

        self.get_project_raw(req["project_id"], actor)
        clean_updates = {k: v for k, v in updates.items() if v is not None}
        if not clean_updates:
            return req
        clean_updates["updated_at"] = _utc_now()

        if self.use_supabase:
            self._supabase.table("requirements").update(clean_updates).eq("id", requirement_id).execute()
        else:
            set_clause = ", ".join(f"{k} = ?" for k in clean_updates.keys())
            with self._conn() as conn:
                conn.execute(
                    f"UPDATE requirements SET {set_clause} WHERE id = ?",
                    (*clean_updates.values(), requirement_id),
                )

        self._recompute_project_completeness(req["project_id"], actor)
        self.add_activity(req["project_id"], actor, "requirement_updated", f"Updated {req['code']}", req["title"])
        reqs = self.list_requirements(req["project_id"], actor)
        return next(r for r in reqs if r["id"] == requirement_id)

    def delete_requirement(self, requirement_id: str, actor: dict) -> None:
        if self.use_supabase:
            res = self._supabase.table("requirements").select("project_id,code").eq("id", requirement_id).execute()
            if not res.data:
                raise HTTPException(status_code=404, detail="Requirement not found.")
            pid = res.data[0]["project_id"]
            self.get_project_raw(pid, actor)
            self._supabase.table("requirements").delete().eq("id", requirement_id).execute()
        else:
            with self._conn() as conn:
                row = conn.execute("SELECT project_id, code FROM requirements WHERE id = ?", (requirement_id,)).fetchone()
                if not row:
                    raise HTTPException(status_code=404, detail="Requirement not found.")
                pid = row["project_id"]
                self.get_project_raw(pid, actor)
                conn.execute("DELETE FROM requirements WHERE id = ?", (requirement_id,))
        self._recompute_project_completeness(pid, actor)

    # ---- Deliverables, Questions & Risks ----

    def create_deliverable(self, project_id: str, actor: dict, data: Dict[str, Any]) -> Dict[str, Any]:
        self.get_project_raw(project_id, actor)
        did = _new_uuid()
        now = _utc_now()
        row = {
            "id": did,
            "project_id": project_id,
            "title": data["title"],
            "description": data.get("description", ""),
            "category": data.get("category", "Frontend"),
            "source_origin": "user_added",
            "priority": data.get("priority", "medium"),
            "completed": False,
            "related_requirement_code": data.get("related_requirement_code"),
            "created_at": now,
            "updated_at": now,
        }
        if self.use_supabase:
            self._supabase.table("deliverables").insert(row).execute()
        else:
            with self._conn() as conn:
                conn.execute(
                    """INSERT INTO deliverables (id, project_id, title, description, category, source_origin,
                       priority, completed, related_requirement_code, created_at, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        did, project_id, row["title"], row["description"], row["category"],
                        row["source_origin"], row["priority"], 0, row["related_requirement_code"], now, now,
                    ),
                )
        return row

    def update_deliverable(self, deliverable_id: str, actor: dict, updates: Dict[str, Any]) -> Dict[str, Any]:
        if self.use_supabase:
            res = self._supabase.table("deliverables").select("*").eq("id", deliverable_id).execute()
            if not res.data:
                raise HTTPException(status_code=404, detail="Deliverable not found.")
            row = res.data[0]
        else:
            with self._conn() as conn:
                r = conn.execute("SELECT * FROM deliverables WHERE id = ?", (deliverable_id,)).fetchone()
                if not r:
                    raise HTTPException(status_code=404, detail="Deliverable not found.")
                row = dict(r)
        self.get_project_raw(row["project_id"], actor)
        clean = {k: v for k, v in updates.items() if v is not None}
        clean["updated_at"] = _utc_now()
        if self.use_supabase:
            updated = self._supabase.table("deliverables").update(clean).eq("id", deliverable_id).execute().data[0]
            return updated
        sql_vals = {k: (int(v) if isinstance(v, bool) else v) for k, v in clean.items()}
        set_clause = ", ".join(f"{k} = ?" for k in sql_vals.keys())
        with self._conn() as conn:
            conn.execute(f"UPDATE deliverables SET {set_clause} WHERE id = ?", (*sql_vals.values(), deliverable_id))
            r = conn.execute("SELECT * FROM deliverables WHERE id = ?", (deliverable_id,)).fetchone()
            d = dict(r)
            d["completed"] = bool(d.get("completed"))
            return d

    def create_question(self, project_id: str, actor: dict, data: Dict[str, Any]) -> Dict[str, Any]:
        self.get_project_raw(project_id, actor)
        qid = _new_uuid()
        now = _utc_now()
        row = {
            "id": qid,
            "project_id": project_id,
            "question_text": data["question_text"],
            "reason": data.get("reason", ""),
            "related_requirement_code": data.get("related_requirement_code"),
            "priority": data.get("priority", "high"),
            "expected_response_type": data.get("expected_response_type", "decision"),
            "status": "pending",
            "client_answer": "",
            "created_at": now,
            "updated_at": now,
        }
        if self.use_supabase:
            self._supabase.table("client_questions").insert(row).execute()
        else:
            with self._conn() as conn:
                conn.execute(
                    """INSERT INTO client_questions (id, project_id, question_text, reason, related_requirement_code,
                       priority, expected_response_type, status, client_answer, created_at, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        qid, project_id, row["question_text"], row["reason"], row["related_requirement_code"],
                        row["priority"], row["expected_response_type"], row["status"], row["client_answer"], now, now,
                    ),
                )
        return row

    def update_question(self, question_id: str, actor: dict, updates: Dict[str, Any]) -> Dict[str, Any]:
        if self.use_supabase:
            res = self._supabase.table("client_questions").select("*").eq("id", question_id).execute()
            if not res.data:
                raise HTTPException(status_code=404, detail="Client question not found.")
            row = res.data[0]
        else:
            with self._conn() as conn:
                r = conn.execute("SELECT * FROM client_questions WHERE id = ?", (question_id,)).fetchone()
                if not r:
                    raise HTTPException(status_code=404, detail="Client question not found.")
                row = dict(r)
        self.get_project_raw(row["project_id"], actor)
        clean = {k: v for k, v in updates.items() if v is not None}
        clean["updated_at"] = _utc_now()
        if self.use_supabase:
            updated = self._supabase.table("client_questions").update(clean).eq("id", question_id).execute().data[0]
        else:
            set_clause = ", ".join(f"{k} = ?" for k in clean.keys())
            with self._conn() as conn:
                conn.execute(f"UPDATE client_questions SET {set_clause} WHERE id = ?", (*clean.values(), question_id))
                updated = dict(conn.execute("SELECT * FROM client_questions WHERE id = ?", (question_id,)).fetchone())

        ans_text = str(clean.get("client_answer") or "").strip()
        if ans_text and updated.get("status") == "answered":
            if ans_text != str(row.get("client_answer") or "").strip():
                self._record_project_decision(
                    row["project_id"],
                    "question_answered",
                    updated.get("question_text") or "Clarification answered",
                    ans_text,
                    actor.get("user_name") or "Project team member",
                    actor.get("user_email") or "",
                )
            self._apply_answers_and_scope_alerts(row["project_id"], actor, [(updated, ans_text)], trigger_regenerate=False)
        else:
            self._recompute_project_completeness(row["project_id"], actor)
        return updated

    def update_collaboration_state(self, project_id: str, actor: dict, updates: Dict[str, Any]) -> Dict[str, Any]:
        proj = self.get_project_raw(project_id, actor)
        breakdown = dict(proj.get("completeness_breakdown") or {})
        collab = self._merge_collab_defaults(breakdown.get("collaboration") or {})
        for k in ("client_email", "client_name", "reminder_hours", "auto_followup_enabled", "last_sent_at", "next_followup_at", "followup_count", "email_history", "approved_requirement_codes", "approved_by_client_at", "client_approval_note", "scope_baselines"):
            if k in updates and updates[k] is not None:
                collab[k] = updates[k]
        breakdown["collaboration"] = collab
        now = _utc_now()
        if self.use_supabase:
            self._supabase.table("projects").update({"completeness_breakdown": breakdown, "updated_at": now}).eq("id", project_id).execute()
        else:
            with self._conn() as conn:
                conn.execute(
                    "UPDATE projects SET completeness_breakdown = ?, updated_at = ? WHERE id = ?",
                    (json.dumps(breakdown), now, project_id),
                )
        return collab

    def freeze_approved_scope(self, project_id: str, actor: dict) -> Dict[str, Any]:
        """Save an immutable, versioned snapshot of client-approved requirements."""
        detail = self.get_project_detail(project_id, actor)
        collaboration = detail.get("collaboration") or {}
        requested_codes = {str(code).strip().upper() for code in collaboration.get("approved_requirement_codes") or []}
        approved = [
            item for item in detail.get("requirements", [])
            if str(item.get("code") or "").strip().upper() in requested_codes
        ]
        if not approved:
            raise HTTPException(status_code=409, detail="Get client approval for at least one requirement before freezing the scope.")
        approved_codes = {str(item.get("code") or "").strip().upper() for item in approved}
        prior = list(collaboration.get("scope_baselines") or [])
        snapshot = {
            "id": _new_uuid(),
            "version": len(prior) + 1,
            "frozen_at": _utc_now(),
            "frozen_by": actor.get("user_name") or actor.get("user_email") or "Project owner",
            "requirement_codes": sorted(approved_codes),
            "requirements": [
                {"code": item.get("code"), "title": item.get("title"), "description": item.get("description")}
                for item in approved
            ],
        }
        self.update_collaboration_state(project_id, actor, {"scope_baselines": [*prior, snapshot]})
        self.add_activity(
            project_id, actor, "scope_baseline_frozen",
            f"Scope baseline v{snapshot['version']} frozen",
            f"Captured {len(approved)} client-approved requirement(s): {', '.join(snapshot['requirement_codes'][:12])}",
            "success",
        )
        return snapshot

    def save_project_blueprint(self, project_id: str, actor: dict, blueprint: Dict[str, Any]) -> Dict[str, Any]:
        proj = self.get_project_raw(project_id, actor)
        breakdown = dict(proj.get("completeness_breakdown") or {})
        had_blueprint = isinstance(breakdown.get("blueprint"), dict)
        breakdown["blueprint"] = blueprint
        now = _utc_now()
        if self.use_supabase:
            self._supabase.table("projects").update({"completeness_breakdown": breakdown, "updated_at": now}).eq("id", project_id).execute()
        else:
            with self._conn() as conn:
                conn.execute(
                    "UPDATE projects SET completeness_breakdown = ?, updated_at = ? WHERE id = ?",
                    (json.dumps(breakdown), now, project_id),
                )
        self.add_activity(
            project_id=project_id,
            actor=actor,
            event_type="blueprint_updated" if had_blueprint else "blueprint_generated",
            title="Updated Technical Blueprint & Roadmap" if had_blueprint else "Generated Technical Blueprint & Roadmap",
            detail=(
                f"{len(blueprint.get('tech_stack') or [])} stack layers, "
                f"{len(blueprint.get('database_tables') or [])} DB tables, "
                f"{blueprint.get('effort', {}).get('total_estimated_hours', 0)} est. hours."
            ),
            severity="success",
        )
        return blueprint

    def _is_missing_table_error(self, exc: Exception) -> bool:
        msg = str(exc).lower()
        return "pgrst205" in msg or "could not find the table" in msg or "does not exist" in msg

    def claim_email_send_safe(self, project_id: str, actor: dict, idempotency_key: str) -> Dict[str, Any]:
        try:
            return self.claim_email_send_request(project_id, actor, idempotency_key)
        except Exception as exc:
            if not self._is_missing_table_error(exc):
                raise
        proj = self.get_project_raw(project_id, actor)
        if not re.fullmatch(r"[A-Za-z0-9._:-]{16,80}", idempotency_key or ""):
            raise HTTPException(status_code=400, detail="A valid email send request key is required.")
        breakdown = dict(proj.get("completeness_breakdown") or {})
        store = dict(breakdown.get("email_send_requests") or {})
        existing = store.get(idempotency_key)
        if existing:
            return {
                "claimed": False,
                "status": existing.get("status") or "processing",
                "response": existing.get("response") or {},
            }
        store[idempotency_key] = {"status": "processing", "response": {}, "updated_at": _utc_now()}
        # Keep most recent 25 keys bounded in JSON
        if len(store) > 25:
            for k in list(store.keys())[:-25]:
                store.pop(k, None)
        breakdown["email_send_requests"] = store
        self.update_project(project_id, actor, {"completeness_breakdown": breakdown})
        return {"claimed": True, "status": "processing", "response": {}}

    def complete_email_send_safe(
        self,
        project_id: str,
        actor: dict,
        idempotency_key: str,
        status_value: str,
        response_payload: Dict[str, Any],
    ) -> None:
        try:
            self.complete_email_send_request(project_id, actor, idempotency_key, status_value, response_payload)
            return
        except Exception as exc:
            if not self._is_missing_table_error(exc):
                raise
        proj = self.get_project_raw(project_id, actor)
        breakdown = dict(proj.get("completeness_breakdown") or {})
        store = dict(breakdown.get("email_send_requests") or {})
        store[idempotency_key] = {
            "status": status_value,
            "response": response_payload,
            "updated_at": _utc_now(),
        }
        breakdown["email_send_requests"] = store
        self.update_project(project_id, actor, {"completeness_breakdown": breakdown})

    def record_email_outreach(
        self,
        project_id: str,
        actor: dict,
        client_email: str,
        client_name: str,
        mode: str,
        subject: str,
        delivery_result: Dict[str, Any],
        reminder_hours: int,
        auto_followup_enabled: bool,
        unanswered_count: int,
    ) -> Dict[str, Any]:
        proj = self.get_project_raw(project_id, actor)
        breakdown = dict(proj.get("completeness_breakdown") or {})
        collab = self._merge_collab_defaults(breakdown.get("collaboration") or {})
        now_dt = datetime.now(timezone.utc)
        now = now_dt.isoformat()
        sent = bool(delivery_result.get("sent"))
        next_at = (now_dt + timedelta(hours=reminder_hours)).isoformat() if (auto_followup_enabled and unanswered_count > 0) else None

        history = list(collab.get("email_history") or [])
        history.insert(0, {
            "id": _new_uuid(),
            "mode": mode,
            "recipient": client_email,
            "subject": subject,
            "sent": sent,
            "delivery_status": delivery_result.get("delivery_status", "unknown"),
            "provider": delivery_result.get("provider", "none"),
            "unanswered_count": unanswered_count,
            "sent_at": now,
        })
        collab.update({
            "client_email": client_email,
            "client_name": client_name,
            "reminder_hours": reminder_hours,
            "auto_followup_enabled": auto_followup_enabled,
            "last_sent_at": now if sent else collab.get("last_sent_at"),
            "next_followup_at": next_at,
            "followup_count": int(collab.get("followup_count") or 0) + (1 if (sent and mode == "followup") else 0),
            "email_history": history[:20],
        })
        updated_collab = self.update_collaboration_state(project_id, actor, collab)

        # Mark pending questions as 'sent' when dispatched via real SMTP
        if sent:
            if self.use_supabase:
                self._supabase.table("client_questions").update({"status": "sent", "updated_at": now}).eq("project_id", project_id).eq("status", "pending").execute()
            else:
                with self._conn() as conn:
                    conn.execute(
                        "UPDATE client_questions SET status = 'sent', updated_at = ? WHERE project_id = ? AND status = 'pending'",
                        (now, project_id),
                    )
            event_type = "followup_email_sent" if mode == "followup" else "client_email_sent"
            title = f"{'Follow-up reminder' if mode == 'followup' else 'Clarification email'} sent to {client_email}"
            self.add_activity(project_id, actor, event_type, title, f"Subject: {subject} ({unanswered_count} open questions)", "info")
        else:
            self.add_activity(project_id, actor, "client_email_drafted", f"Prepared clarification email for {client_email}", f"Subject: {subject} (SMTP not configured)", "info")
        return updated_collab

    def claim_email_send_request(self, project_id: str, actor: dict, idempotency_key: str) -> Dict[str, Any]:
        """Atomically claim a caller-provided key before an outbound send is attempted."""
        self.get_project_raw(project_id, actor)
        if not re.fullmatch(r"[A-Za-z0-9._:-]{16,80}", idempotency_key or ""):
            raise HTTPException(status_code=400, detail="A valid email send request key is required.")
        now = _utc_now()
        row = {
            "project_id": project_id,
            "idempotency_key": idempotency_key,
            "status": "processing",
            "response_json": {} if self.use_supabase else "{}",
            "created_at": now,
            "updated_at": now,
        }
        if self.use_supabase:
            try:
                self._supabase.table("email_send_requests").insert(row).execute()
                return {"claimed": True, "status": "processing", "response": {}}
            except Exception:
                existing = self._supabase.table("email_send_requests").select(
                    "status,response_json"
                ).eq("project_id", project_id).eq("idempotency_key", idempotency_key).limit(1).execute()
                if not existing.data:
                    raise
                item = existing.data[0]
                response = item.get("response_json") or {}
                if isinstance(response, str):
                    try:
                        response = json.loads(response)
                    except json.JSONDecodeError:
                        response = {}
                return {"claimed": False, "status": item.get("status", "processing"), "response": response}
        with self._conn() as conn:
            cursor = conn.execute(
                "INSERT OR IGNORE INTO email_send_requests "
                "(project_id,idempotency_key,status,response_json,created_at,updated_at) VALUES (?,?,?,?,?,?)",
                (project_id, idempotency_key, "processing", "{}", now, now),
            )
            if cursor.rowcount:
                return {"claimed": True, "status": "processing", "response": {}}
            existing = conn.execute(
                "SELECT status,response_json FROM email_send_requests WHERE project_id = ? AND idempotency_key = ?",
                (project_id, idempotency_key),
            ).fetchone()
            return {
                "claimed": False,
                "status": existing["status"],
                "response": json.loads(existing["response_json"] or "{}"),
            }

    def complete_email_send_request(
        self,
        project_id: str,
        actor: dict,
        idempotency_key: str,
        status_value: str,
        response: Dict[str, Any],
    ) -> None:
        self.get_project_raw(project_id, actor)
        clean_status = status_value if status_value in ("completed", "failed") else "failed"
        now = _utc_now()
        if self.use_supabase:
            self._supabase.table("email_send_requests").update({
                "status": clean_status,
                "response_json": response,
                "updated_at": now,
            }).eq("project_id", project_id).eq("idempotency_key", idempotency_key).execute()
            return
        with self._conn() as conn:
            conn.execute(
                "UPDATE email_send_requests SET status = ?, response_json = ?, updated_at = ? "
                "WHERE project_id = ? AND idempotency_key = ?",
                (clean_status, json.dumps(response), now, project_id, idempotency_key),
            )

    def _insert_scope_alert_risk(self, project_id: str, actor: dict, alert: Dict[str, Any]) -> None:
        now = _utc_now()
        rid = _new_uuid()
        row = {
            "id": rid,
            "project_id": project_id,
            "name": alert["name"],
            "category": alert.get("category", "scope_expansion"),
            "severity": alert.get("severity", "high"),
            "reason": alert.get("reason", ""),
            "potential_impact": alert.get("potential_impact", ""),
            "recommended_action": alert.get("recommended_action", ""),
            "related_requirement_code": alert.get("related_requirement_code"),
            "is_source_supported": bool(alert.get("is_source_supported", True)),
            "status": "open",
            "created_at": now,
            "updated_at": now,
        }
        if self.use_supabase:
            existing = self._supabase.table("risks").select("name").eq("project_id", project_id).execute().data or []
            if any(r.get("name") == row["name"] for r in existing):
                return
            self._supabase.table("risks").insert(row).execute()
        else:
            with self._conn() as conn:
                existing = conn.execute("SELECT name FROM risks WHERE project_id = ?", (project_id,)).fetchall()
                if any(r["name"] == row["name"] for r in existing):
                    return
                conn.execute(
                    """INSERT INTO risks (id, project_id, name, category, severity, reason, potential_impact,
                       recommended_action, related_requirement_code, is_source_supported, status, created_at, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        rid, project_id, row["name"], row["category"], row["severity"], row["reason"],
                        row["potential_impact"], row["recommended_action"], row["related_requirement_code"],
                        int(row["is_source_supported"]), row["status"], now, now,
                    ),
                )

    def _apply_answers_and_scope_alerts(
        self,
        project_id: str,
        actor: dict,
        answered_pairs: List[tuple[Dict[str, Any], str]],
        trigger_regenerate: bool = True,
    ) -> Dict[str, Any]:
        detail = self.get_project_detail(project_id, actor)
        reqs = detail["requirements"]
        orig_text = (detail.get("original_request") or {}).get("raw_text") or ""

        updated_requirements_count = 0

        for q_obj, ans in answered_pairs:
            rel_code = (q_obj.get("related_requirement_code") or "").strip().upper()
            matched_req = None
            if rel_code:
                matched_req = next((r for r in reqs if (r.get("code") or "").strip().upper() == rel_code), None)
            if matched_req is None:
                # Auto-link by keyword overlap if no explicit code was attached
                q_words = {w for w in re.findall(r"[a-z0-9]{4,}", (q_obj.get("question_text") or "").lower())}
                best_score = 0
                for r in reqs:
                    if r.get("status") == "resolved":
                        continue
                    r_words = {w for w in re.findall(r"[a-z0-9]{4,}", f"{r.get('title', '')} {r.get('description', '')}".lower())}
                    ov = len(q_words & r_words)
                    if ov > best_score and ov >= 2:
                        best_score = ov
                        matched_req = r

            if matched_req is not None:
                next_cls = (
                    "confirmed"
                    if matched_req.get("classification") in ("unclear", "missing", "assumption")
                    else matched_req.get("classification", "confirmed")
                )
                self.update_requirement(
                    matched_req["id"],
                    actor,
                    {
                        "status": "resolved",
                        "classification": next_cls,
                        "clarification": f"Client answered: {ans}",
                    },
                )
                updated_requirements_count += 1
            self.add_activity(
                project_id,
                actor,
                "client_answer_recorded",
                f"Client answered: {(q_obj.get('question_text') or '')[:70]}",
                f"Response: {ans[:220]}" + (f" (Linked {matched_req['code']})" if matched_req else ""),
                "info",
            )

        scope_alerts = detect_scope_changes_from_answers(orig_text, answered_pairs)
        baselines = ((detail.get("collaboration") or {}).get("scope_baselines") or [])
        if scope_alerts and baselines:
            baseline = baselines[-1]
            for alert in scope_alerts:
                alert["name"] = f"Post-baseline: {alert['name']}"
                alert["reason"] += f" This was identified after scope baseline v{baseline.get('version')} was frozen on {str(baseline.get('frozen_at') or '')[:10]}."
                alert["scope_baseline_version"] = baseline.get("version")
        for alert in scope_alerts:
            self._insert_scope_alert_risk(project_id, actor, alert)
            self.add_activity(project_id, actor, "scope_change_detected", alert["name"], alert["reason"], "warning")

        self._recompute_project_completeness(project_id, actor)
        completeness_score = None
        brief_regenerated = False
        if trigger_regenerate:
            updated_proj = self.regenerate_brief(project_id, actor)
            completeness_score = updated_proj.get("completeness_score")
            brief_regenerated = True
        else:
            refreshed = self.get_project_raw(project_id, actor)
            completeness_score = refreshed.get("completeness_score")

        return {
            "updated_requirements_count": updated_requirements_count,
            "scope_change_alerts": scope_alerts,
            "completeness_score": completeness_score,
            "brief_regenerated": brief_regenerated,
        }

    def delete_question(self, question_id: str, actor: dict) -> None:
        if self.use_supabase:
            res = self._supabase.table("client_questions").select("project_id").eq("id", question_id).execute()
            if not res.data:
                raise HTTPException(status_code=404, detail="Client question not found.")
            pid = res.data[0]["project_id"]
            self.get_project_raw(pid, actor)
            self._supabase.table("client_questions").delete().eq("id", question_id).execute()
        else:
            with self._conn() as conn:
                r = conn.execute("SELECT project_id FROM client_questions WHERE id = ?", (question_id,)).fetchone()
                if not r:
                    raise HTTPException(status_code=404, detail="Client question not found.")
                pid = r["project_id"]
                self.get_project_raw(pid, actor)
                conn.execute("DELETE FROM client_questions WHERE id = ?", (question_id,))
        self._recompute_project_completeness(pid, actor)

    @staticmethod
    def _is_missing_table_error(exc: Exception) -> bool:
        code = getattr(exc, "code", None)
        msg = str(exc)
        return code == "PGRST205" or "PGRST205" in msg or "Could not find the table" in msg

    @staticmethod
    def _share_token_hash(token: str) -> str:
        return hashlib.sha256(token.encode("utf-8")).hexdigest()

    def create_client_share_link(
        self,
        project_id: str,
        actor: dict,
        expires_in_days: int = 30,
        revoke_existing: bool = True,
    ) -> Dict[str, Any]:
        """Create (and optionally rotate) a project's public clarification link and return the new token once."""
        if expires_in_days < 1 or expires_in_days > 365:
            raise HTTPException(status_code=400, detail="Link expiry must be between 1 and 365 days.")
        proj = self.get_project_raw(project_id, actor)
        now = datetime.now(timezone.utc)
        now_text = now.isoformat()
        expires_at = (now + timedelta(days=expires_in_days)).isoformat()
        token = secrets.token_urlsafe(32)
        row = {
            "id": _new_uuid(),
            "project_id": project_id,
            "token_hash": self._share_token_hash(token),
            "expires_at": expires_at,
            "revoked_at": None,
            "created_by_user_id": actor.get("user_id"),
            "owner_session_id": actor["session_id"],
            "created_at": now_text,
        }
        if self.use_supabase:
            try:
                if revoke_existing:
                    self._supabase.table("client_share_links").update({"revoked_at": now_text}).eq(
                        "project_id", project_id
                    ).is_("revoked_at", "null").execute()
                self._supabase.table("client_share_links").insert(row).execute()
            except Exception as exc:
                if not self._is_missing_table_error(exc):
                    raise
                # Fallback when migration 003 has not been applied on remote Supabase yet:
                # embed a signed clarification token inside completeness_breakdown.share_links.
                token = create_clarification_share_token(project_id)
                row["token_hash"] = self._share_token_hash(token)
                breakdown = dict(proj.get("completeness_breakdown") or {})
                links = list(breakdown.get("share_links") or [])
                if revoke_existing:
                    for lk in links:
                        if not lk.get("revoked_at"):
                            lk["revoked_at"] = now_text
                links.insert(0, {
                    "id": row["id"],
                    "project_id": project_id,
                    "token_hash": row["token_hash"],
                    "expires_at": expires_at,
                    "revoked_at": None,
                    "created_at": now_text,
                })
                breakdown["share_links"] = links[:20]
                self._supabase.table("projects").update(
                    {"completeness_breakdown": breakdown, "updated_at": now_text}
                ).eq("id", project_id).execute()
        else:
            with self._conn() as conn:
                if revoke_existing:
                    conn.execute(
                        "UPDATE client_share_links SET revoked_at = ? WHERE project_id = ? AND revoked_at IS NULL",
                        (now_text, project_id),
                    )
                conn.execute(
                    """INSERT INTO client_share_links
                       (id, project_id, token_hash, expires_at, revoked_at, created_by_user_id, owner_session_id, created_at)
                       VALUES (?, ?, ?, ?, NULL, ?, ?, ?)""",
                    (row["id"], project_id, row["token_hash"], expires_at, actor.get("user_id"), actor["session_id"], now_text),
                )
        self.add_activity(project_id, actor, "client_link_created", "Created a client clarification link", f"Expires {expires_at}")
        return {"id": row["id"], "share_token": token, "expires_at": expires_at, "created_at": now_text}

    def list_client_share_links(self, project_id: str, actor: dict) -> List[Dict[str, Any]]:
        proj = self.get_project_raw(project_id, actor)
        if self.use_supabase:
            try:
                rows = self._supabase.table("client_share_links").select(
                    "id,project_id,expires_at,revoked_at,created_at"
                ).eq("project_id", project_id).order("created_at", desc=True).limit(20).execute().data or []
            except Exception as exc:
                if not self._is_missing_table_error(exc):
                    raise
                rows = [
                    {
                        "id": lk["id"],
                        "project_id": project_id,
                        "expires_at": lk["expires_at"],
                        "revoked_at": lk.get("revoked_at"),
                        "created_at": lk["created_at"],
                    }
                    for lk in ((proj.get("completeness_breakdown") or {}).get("share_links") or [])[:20]
                ]
        else:
            with self._conn() as conn:
                rows = [dict(r) for r in conn.execute(
                    "SELECT id, project_id, expires_at, revoked_at, created_at FROM client_share_links WHERE project_id = ? ORDER BY created_at DESC LIMIT 20",
                    (project_id,),
                ).fetchall()]
        now = datetime.now(timezone.utc)
        for row in rows:
            expiry = datetime.fromisoformat(row["expires_at"].replace("Z", "+00:00"))
            row["status"] = "revoked" if row.get("revoked_at") else "expired" if expiry <= now else "active"
        return rows

    def revoke_client_share_link(self, project_id: str, link_id: str, actor: dict) -> Dict[str, Any]:
        proj = self.get_project_raw(project_id, actor)
        now = _utc_now()
        if self.use_supabase:
            try:
                result = self._supabase.table("client_share_links").update({"revoked_at": now}).eq(
                    "id", link_id
                ).eq("project_id", project_id).is_("revoked_at", "null").execute()
                if not result.data:
                    raise HTTPException(status_code=404, detail="Active client link not found.")
            except Exception as exc:
                if not self._is_missing_table_error(exc):
                    raise
                breakdown = dict(proj.get("completeness_breakdown") or {})
                links = list(breakdown.get("share_links") or [])
                matched = False
                for lk in links:
                    if lk.get("id") == link_id and not lk.get("revoked_at"):
                        lk["revoked_at"] = now
                        matched = True
                        break
                if not matched:
                    raise HTTPException(status_code=404, detail="Active client link not found.")
                breakdown["share_links"] = links
                self._supabase.table("projects").update(
                    {"completeness_breakdown": breakdown, "updated_at": now}
                ).eq("id", project_id).execute()
        else:
            with self._conn() as conn:
                cursor = conn.execute(
                    "UPDATE client_share_links SET revoked_at = ? WHERE id = ? AND project_id = ? AND revoked_at IS NULL",
                    (now, link_id, project_id),
                )
                if cursor.rowcount == 0:
                    raise HTTPException(status_code=404, detail="Active client link not found.")
        self.add_activity(project_id, actor, "client_link_revoked", "Revoked a client clarification link")
        return {"id": link_id, "revoked_at": now, "status": "revoked"}

    def resolve_client_share_link(self, token: str) -> Dict[str, Any]:
        token_hash = self._share_token_hash(token)
        if self.use_supabase:
            try:
                rows = self._supabase.table("client_share_links").select(
                    "id,project_id,expires_at,revoked_at"
                ).eq("token_hash", token_hash).limit(1).execute().data or []
                row = rows[0] if rows else None
            except Exception as exc:
                if not self._is_missing_table_error(exc):
                    raise
                pid = verify_clarification_share_token(token)
                res = self._supabase.table("projects").select("id,completeness_breakdown").eq("id", pid).limit(1).execute()
                if not res.data:
                    raise HTTPException(status_code=404, detail="This client link is invalid, expired, or revoked.")
                links = ((res.data[0].get("completeness_breakdown") or {}).get("share_links") or [])
                row = next((lk for lk in links if lk.get("token_hash") == token_hash), None)
                if row is None:
                    # Also accept valid HMAC tokens issued directly by /analyze or older links
                    return {"id": pid, "project_id": pid, "expires_at": (datetime.now(timezone.utc) + timedelta(days=30)).isoformat(), "revoked_at": None}
        else:
            with self._conn() as conn:
                found = conn.execute(
                    "SELECT id, project_id, expires_at, revoked_at FROM client_share_links WHERE token_hash = ?",
                    (token_hash,),
                ).fetchone()
                row = dict(found) if found else None
        if not row or row.get("revoked_at") or datetime.fromisoformat(
            row["expires_at"].replace("Z", "+00:00")
        ) <= datetime.now(timezone.utc):
            raise HTTPException(status_code=404, detail="This client link is invalid, expired, or revoked.")
        return row

    def _record_project_decision(
        self,
        project_id: str,
        decision_type: str,
        subject: str,
        decision_text: str,
        actor_name: str = "",
        actor_email: str = "",
    ) -> None:
        row = {
            "id": _new_uuid(), "project_id": project_id, "decision_type": decision_type,
            "subject": subject, "decision_text": decision_text,
            "actor_name": actor_name[:120], "actor_email": actor_email[:200], "created_at": _utc_now(),
        }
        if self.use_supabase:
            try:
                self._supabase.table("project_decisions").insert(row).execute()
            except Exception as exc:
                if not self._is_missing_table_error(exc):
                    raise
                res = self._supabase.table("projects").select("completeness_breakdown").eq("id", project_id).limit(1).execute()
                if res.data:
                    breakdown = dict(res.data[0].get("completeness_breakdown") or {})
                    decs = list(breakdown.get("decision_history") or [])
                    decs.insert(0, row)
                    breakdown["decision_history"] = decs[:200]
                    self._supabase.table("projects").update(
                        {"completeness_breakdown": breakdown, "updated_at": _utc_now()}
                    ).eq("id", project_id).execute()
        else:
            with self._conn() as conn:
                conn.execute(
                    """INSERT INTO project_decisions
                       (id, project_id, decision_type, subject, decision_text, actor_name, actor_email, created_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                    tuple(row[k] for k in ("id", "project_id", "decision_type", "subject", "decision_text", "actor_name", "actor_email", "created_at")),
                )

    def list_project_decisions(self, project_id: str, actor: dict) -> List[Dict[str, Any]]:
        proj = self.get_project_raw(project_id, actor)
        if self.use_supabase:
            try:
                return self._supabase.table("project_decisions").select("*").eq(
                    "project_id", project_id
                ).order("created_at", desc=True).limit(200).execute().data or []
            except Exception as exc:
                if not self._is_missing_table_error(exc):
                    raise
                return list((proj.get("completeness_breakdown") or {}).get("decision_history") or [])[:200]
        with self._conn() as conn:
            return [dict(r) for r in conn.execute(
                "SELECT * FROM project_decisions WHERE project_id = ? ORDER BY created_at DESC LIMIT 200",
                (project_id,),
            ).fetchall()]

    def get_public_clarification_bundle(self, project_id: str) -> Dict[str, Any]:
        """Return ONLY public-safe clarification & requirement-approval data (never raw private emails/internal risks)."""
        if self.use_supabase:
            res = self._supabase.table("projects").select("id,name,category,completeness_breakdown,updated_at").eq("id", project_id).execute()
            if not res.data:
                raise HTTPException(status_code=404, detail="Clarification link not found.")
            proj = res.data[0]
            qs = self._supabase.table("client_questions").select(
                "id,question_text,reason,related_requirement_code,priority,expected_response_type,status,client_answer"
            ).eq("project_id", project_id).execute().data or []
            reqs = self._supabase.table("requirements").select(
                "code,title,description,classification,priority,status,clarification"
            ).eq("project_id", project_id).order("code").execute().data or []
        else:
            with self._conn() as conn:
                p_row = conn.execute(
                    "SELECT id, name, category, completeness_breakdown, updated_at FROM projects WHERE id = ?",
                    (project_id,),
                ).fetchone()
                if not p_row:
                    raise HTTPException(status_code=404, detail="Clarification link not found.")
                proj = self._parse_project_row(p_row)
                qs = [
                    dict(r)
                    for r in conn.execute(
                        """SELECT id, question_text, reason, related_requirement_code, priority,
                           expected_response_type, status, client_answer
                           FROM client_questions WHERE project_id = ?""",
                        (project_id,),
                    ).fetchall()
                ]
                reqs = [
                    dict(r)
                    for r in conn.execute(
                        """SELECT code, title, description, classification, priority, status, clarification
                           FROM requirements WHERE project_id = ? ORDER BY code""",
                        (project_id,),
                    ).fetchall()
                ]

        collab = (proj.get("completeness_breakdown") or {}).get("collaboration") or {}
        reviewable_reqs = [
            r for r in reqs
            if r.get("classification") in ("confirmed", "unclear") or r.get("status") == "resolved"
        ]
        return {
            "project_id": proj["id"],
            "project_name": proj["name"],
            "category": proj["category"],
            "questions": qs,
            "requirements_for_approval": reviewable_reqs,
            "approved_requirement_codes": list(collab.get("approved_requirement_codes") or []),
            "approved_by_client_at": collab.get("approved_by_client_at"),
        }

    def approve_public_requirements(
        self,
        project_id: str,
        approved_codes: List[str],
        client_name: str = "",
        client_email: str = "",
        approval_note: str = "",
    ) -> Dict[str, Any]:
        if self.use_supabase:
            res = self._supabase.table("projects").select("id,owner_session_id,user_id").eq("id", project_id).execute()
            proj_meta = res.data[0] if res.data else None
        else:
            with self._conn() as conn:
                row = conn.execute("SELECT id, owner_session_id, user_id FROM projects WHERE id = ?", (project_id,)).fetchone()
                proj_meta = dict(row) if row else None
        if not proj_meta:
            raise HTTPException(status_code=404, detail="Clarification link not found.")

        owner_actor = {
            "session_id": proj_meta.get("owner_session_id") or "",
            "user_id": proj_meta.get("user_id"),
            "authenticated": False,
        }
        now = _utc_now()
        clean_codes = sorted({c.strip().upper() for c in approved_codes if c.strip()})
        project_detail = self.get_project_detail(project_id, owner_actor)
        valid_codes = {
            (item.get("code") or "").strip().upper()
            for item in project_detail.get("requirements", [])
            if item.get("classification") in ("confirmed", "unclear") or item.get("status") == "resolved"
        }
        invalid_codes = sorted(set(clean_codes) - valid_codes)
        if invalid_codes:
            raise HTTPException(status_code=400, detail="Approval contains requirements that are not part of this project.")
        self.update_collaboration_state(
            project_id,
            owner_actor,
            {
                "approved_requirement_codes": clean_codes,
                "approved_by_client_at": now,
                "client_approval_note": approval_note.strip(),
            },
        )
        self._record_project_decision(
            project_id,
            "requirements_approved",
            "Requirement approval",
            ", ".join(clean_codes) or "No requirements selected",
            client_name.strip(),
            client_email.strip(),
        )
        # Mark explicitly approved items as resolved if still open/confirmed
        detail = self.get_project_detail(project_id, owner_actor)
        for r in detail["requirements"]:
            if (r.get("code") or "").upper() in clean_codes and r.get("status") != "resolved":
                self.update_requirement(
                    r["id"],
                    owner_actor,
                    {
                        "status": "resolved",
                        "classification": "confirmed" if r.get("classification") in ("unclear", "missing") else r.get("classification", "confirmed"),
                        "clarification": r.get("clarification") or f"Approved by client ({client_name or client_email or 'Portal Sign-Off'}).",
                    },
                )
        who = client_name.strip() or client_email.strip() or "Client stakeholder"
        self.add_activity(
            project_id,
            owner_actor,
            "requirement_approved",
            f"{who} approved {len(clean_codes)} requirement(s)",
            f"Approved codes: {', '.join(clean_codes[:10])}" + (f" • Note: {approval_note}" if approval_note.strip() else ""),
            "info",
        )
        updated_proj = self.regenerate_brief(project_id, owner_actor)
        return {
            "approved_count": len(clean_codes),
            "approved_requirement_codes": clean_codes,
            "approved_by_client_at": now,
            "completeness_score": updated_proj.get("completeness_score"),
            **self.get_public_clarification_bundle(project_id),
        }

    def submit_public_clarification_answers(
        self,
        project_id: str,
        answers: List[Dict[str, str]],
        client_name: str = "",
        client_email: str = "",
    ) -> Dict[str, Any]:
        bundle = self.get_public_clarification_bundle(project_id)
        q_map = {q["id"]: q for q in bundle["questions"]}
        now = _utc_now()
        updated_count = 0
        answered_pairs: List[tuple[Dict[str, Any], str]] = []

        if self.use_supabase:
            proj_res = self._supabase.table("projects").select("id,owner_session_id,user_id").eq("id", project_id).execute()
            proj_meta = proj_res.data[0] if proj_res.data else {}
            owner_actor = {
                "session_id": proj_meta.get("owner_session_id") or "",
                "user_id": proj_meta.get("user_id"),
                "authenticated": False,
            }
            for item in answers:
                ans = (item.get("client_answer") or "").strip()
                qid = item.get("question_id")
                if qid in q_map and ans:
                    self._supabase.table("client_questions").update(
                        {"client_answer": ans, "status": "answered", "updated_at": now}
                    ).eq("id", qid).eq("project_id", project_id).execute()
                    updated_count += 1
                    answered_pairs.append((q_map[qid], ans))
        else:
            with self._conn() as conn:
                p_row = conn.execute(
                    "SELECT id, owner_session_id, user_id FROM projects WHERE id = ?",
                    (project_id,),
                ).fetchone()
                proj_meta = dict(p_row) if p_row else {}
                owner_actor = {
                    "session_id": proj_meta.get("owner_session_id") or "",
                    "user_id": proj_meta.get("user_id"),
                    "authenticated": False,
                }
                for item in answers:
                    ans = (item.get("client_answer") or "").strip()
                    qid = item.get("question_id")
                    if qid in q_map and ans:
                        conn.execute(
                            "UPDATE client_questions SET client_answer = ?, status = 'answered', updated_at = ? WHERE id = ? AND project_id = ?",
                            (ans, now, qid, project_id),
                        )
                        updated_count += 1
                        answered_pairs.append((q_map[qid], ans))

        for question, answer in answered_pairs:
            self._record_project_decision(
                project_id,
                "question_answered",
                question.get("question_text") or "Clarification answered",
                answer,
                client_name.strip(),
                client_email.strip(),
            )

        updated_requirements_count = 0
        completeness_score = None
        brief_regenerated = False
        scope_alerts: List[Dict[str, Any]] = []
        if updated_count > 0 and proj_meta:
            sync_res = self._apply_answers_and_scope_alerts(project_id, owner_actor, answered_pairs, trigger_regenerate=True)
            updated_requirements_count = sync_res["updated_requirements_count"]
            scope_alerts = sync_res["scope_change_alerts"]
            completeness_score = sync_res["completeness_score"]
            brief_regenerated = sync_res["brief_regenerated"]

        return {
            "updated_count": updated_count,
            "updated_requirements_count": updated_requirements_count,
            "brief_regenerated": brief_regenerated,
            "completeness_score": completeness_score,
            "scope_change_alerts": scope_alerts,
            **self.get_public_clarification_bundle(project_id),
        }

    def update_risk(self, risk_id: str, actor: dict, updates: Dict[str, Any]) -> Dict[str, Any]:
        if self.use_supabase:
            res = self._supabase.table("risks").select("*").eq("id", risk_id).execute()
            if not res.data:
                raise HTTPException(status_code=404, detail="Risk not found.")
            row = res.data[0]
        else:
            with self._conn() as conn:
                r = conn.execute("SELECT * FROM risks WHERE id = ?", (risk_id,)).fetchone()
                if not r:
                    raise HTTPException(status_code=404, detail="Risk not found.")
                row = dict(r)
        self.get_project_raw(row["project_id"], actor)
        clean = {k: v for k, v in updates.items() if v is not None}
        clean["updated_at"] = _utc_now()
        if self.use_supabase:
            return self._supabase.table("risks").update(clean).eq("id", risk_id).execute().data[0]
        set_clause = ", ".join(f"{k} = ?" for k in clean.keys())
        with self._conn() as conn:
            conn.execute(f"UPDATE risks SET {set_clause} WHERE id = ?", (*clean.values(), risk_id))
            d = dict(conn.execute("SELECT * FROM risks WHERE id = ?", (risk_id,)).fetchone())
            d["is_source_supported"] = bool(d.get("is_source_supported"))
            return d

    # ---- Brief & Version History ----

    def save_brief(
        self,
        project_id: str,
        actor: dict,
        sections: List[BriefSection],
        summary: Optional[str] = None,
        create_version: bool = False,
        change_summary: str = "Manual brief edit",
    ) -> Dict[str, Any]:
        proj = self.get_project_raw(project_id, actor)
        now = _utc_now()
        serialized_sections = [s.model_dump() for s in sections]
        update_payload: Dict[str, Any] = {
            "brief_sections": serialized_sections,
            "updated_at": now,
        }
        if summary is not None:
            update_payload["summary"] = summary

        if self.use_supabase:
            self._supabase.table("projects").update(update_payload).eq("id", project_id).execute()
        else:
            with self._conn() as conn:
                conn.execute(
                    "UPDATE projects SET brief_sections = ?, summary = ?, updated_at = ? WHERE id = ?",
                    (json.dumps(serialized_sections), summary if summary is not None else proj["summary"], now, project_id),
                )

        if create_version:
            self.create_version(project_id, actor, change_summary)

        return self.get_project_raw(project_id, actor)

    def create_version(self, project_id: str, actor: dict, change_summary: str) -> Dict[str, Any]:
        detail = self.get_project_detail(project_id, actor)
        versions = detail["versions"]
        next_num = (max((v["version_number"] for v in versions), default=0)) + 1
        vid = _new_uuid()
        now = _utc_now()
        row = {
            "id": vid,
            "project_id": project_id,
            "version_number": next_num,
            "brief_snapshot": detail["project"]["brief_sections"],
            "requirements_snapshot": detail["requirements"],
            "change_summary": change_summary,
            "created_by_user_id": actor.get("user_id"),
            "created_at": now,
        }
        if self.use_supabase:
            self._supabase.table("brief_versions").insert(row).execute()
        else:
            with self._conn() as conn:
                conn.execute(
                    """INSERT INTO brief_versions (id, project_id, version_number, brief_snapshot,
                       requirements_snapshot, change_summary, created_by_user_id, created_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        vid, project_id, next_num, json.dumps(row["brief_snapshot"]),
                        json.dumps(row["requirements_snapshot"]), change_summary, actor.get("user_id"), now,
                    ),
                )
        self.add_activity(project_id, actor, "version_created", f"Saved brief version v{next_num}", change_summary)
        return row

    def list_versions(self, project_id: str, actor: dict) -> List[Dict[str, Any]]:
        return self.get_project_detail(project_id, actor)["versions"]

    def restore_version(self, project_id: str, version_id: str, actor: dict) -> Dict[str, Any]:
        versions = self.list_versions(project_id, actor)
        target = next((v for v in versions if v["id"] == version_id), None)
        if not target:
            raise HTTPException(status_code=404, detail="Version not found.")
        sections = [BriefSection(**s) for s in target["brief_snapshot"]]
        return self.save_brief(
            project_id=project_id,
            actor=actor,
            sections=sections,
            create_version=True,
            change_summary=f"Restored from version v{target['version_number']}",
        )

    def regenerate_brief(self, project_id: str, actor: dict) -> Dict[str, Any]:
        detail = self.get_project_detail(project_id, actor)
        sections = regenerate_brief_from_project_detail(detail)
        answered = sum(1 for q in detail["client_questions"] if q.get("status") == "answered")
        return self.save_brief(
            project_id=project_id,
            actor=actor,
            sections=sections,
            create_version=True,
            change_summary=f"Regenerated brief incorporating {answered} client clarification(s)",
        )

    # ---- Chat Persistence ----

    def get_or_create_conversation(self, project_id: str, actor: dict, conversation_id: Optional[str] = None) -> Dict[str, Any]:
        self.get_project_raw(project_id, actor)
        if self.use_supabase:
            if conversation_id:
                res = self._supabase.table("chat_conversations").select("*").eq("id", conversation_id).eq("project_id", project_id).execute()
                if res.data:
                    return res.data[0]
            res = (
                self._supabase.table("chat_conversations").select("*")
                .eq("project_id", project_id).eq("owner_session_id", actor["session_id"])
                .order("updated_at", desc=True).limit(1).execute()
            )
            if res.data:
                return res.data[0]
            conv = {
                "id": _new_uuid(),
                "project_id": project_id,
                "owner_session_id": actor["session_id"],
                "title": "BriefReady Assistant",
                "created_at": _utc_now(),
                "updated_at": _utc_now(),
            }
            self._supabase.table("chat_conversations").insert(conv).execute()
            return conv

        with self._conn() as conn:
            if conversation_id:
                r = conn.execute(
                    "SELECT * FROM chat_conversations WHERE id = ? AND project_id = ?",
                    (conversation_id, project_id),
                ).fetchone()
                if r:
                    return dict(r)
            r = conn.execute(
                "SELECT * FROM chat_conversations WHERE project_id = ? AND owner_session_id = ? ORDER BY updated_at DESC LIMIT 1",
                (project_id, actor["session_id"]),
            ).fetchone()
            if r:
                return dict(r)
            cid = _new_uuid()
            now = _utc_now()
            conn.execute(
                "INSERT INTO chat_conversations (id, project_id, owner_session_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
                (cid, project_id, actor["session_id"], "BriefReady Assistant", now, now),
            )
            return {
                "id": cid,
                "project_id": project_id,
                "owner_session_id": actor["session_id"],
                "title": "BriefReady Assistant",
                "created_at": now,
                "updated_at": now,
            }

    def list_chat_messages(self, project_id: str, actor: dict, conversation_id: Optional[str] = None) -> Dict[str, Any]:
        conv = self.get_or_create_conversation(project_id, actor, conversation_id)
        if self.use_supabase:
            msgs = (
                self._supabase.table("chat_messages").select("*")
                .eq("conversation_id", conv["id"]).order("created_at").execute().data or []
            )
        else:
            with self._conn() as conn:
                rows = conn.execute(
                    "SELECT * FROM chat_messages WHERE conversation_id = ? ORDER BY created_at ASC",
                    (conv["id"],),
                ).fetchall()
                msgs = []
                for r in rows:
                    d = dict(r)
                    if isinstance(d.get("proposed_action"), str) and d["proposed_action"]:
                        d["proposed_action"] = json.loads(d["proposed_action"])
                    d["action_applied"] = bool(d.get("action_applied"))
                    msgs.append(d)
        return {"conversation": conv, "messages": msgs}

    def create_new_conversation(self, project_id: str, actor: dict) -> Dict[str, Any]:
        self.get_project_raw(project_id, actor)
        cid = _new_uuid()
        now = _utc_now()
        conv = {
            "id": cid,
            "project_id": project_id,
            "owner_session_id": actor["session_id"],
            "title": "BriefReady Assistant",
            "created_at": now,
            "updated_at": now,
        }
        if self.use_supabase:
            self._supabase.table("chat_conversations").insert(conv).execute()
        else:
            with self._conn() as conn:
                conn.execute(
                    "INSERT INTO chat_conversations (id, project_id, owner_session_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
                    (cid, project_id, actor["session_id"], "BriefReady Assistant", now, now),
                )
        return conv

    def append_chat_message(
        self,
        conversation_id: str,
        project_id: str,
        role: str,
        content: str,
        proposed_action: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        mid = _new_uuid()
        now = _utc_now()
        row = {
            "id": mid,
            "conversation_id": conversation_id,
            "project_id": project_id,
            "role": role,
            "content": content,
            "proposed_action": proposed_action,
            "action_applied": False,
            "created_at": now,
        }
        if self.use_supabase:
            self._supabase.table("chat_messages").insert(row).execute()
            self._supabase.table("chat_conversations").update({"updated_at": now}).eq("id", conversation_id).execute()
        else:
            with self._conn() as conn:
                conn.execute(
                    """INSERT INTO chat_messages (id, conversation_id, project_id, role, content, proposed_action, action_applied, created_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                    (mid, conversation_id, project_id, role, content, json.dumps(proposed_action) if proposed_action else None, 0, now),
                )
                conn.execute(
                    "UPDATE chat_conversations SET updated_at = ? WHERE id = ?",
                    (now, conversation_id),
                )
        return row

    def get_chat_message(self, project_id: str, message_id: str) -> Optional[Dict[str, Any]]:
        if self.use_supabase:
            res = (
                self._supabase.table("chat_messages")
                .select("*")
                .eq("id", message_id)
                .eq("project_id", project_id)
                .limit(1)
                .execute()
            )
            return res.data[0] if res.data else None
        with self._conn() as conn:
            row = conn.execute(
                "SELECT * FROM chat_messages WHERE id = ? AND project_id = ?",
                (message_id, project_id),
            ).fetchone()
            if not row:
                return None
            d = dict(row)
            if isinstance(d.get("proposed_action"), str) and d["proposed_action"]:
                d["proposed_action"] = json.loads(d["proposed_action"])
            d["action_applied"] = bool(d.get("action_applied"))
            return d

    def mark_chat_action_applied(self, message_id: str) -> None:
        if self.use_supabase:
            self._supabase.table("chat_messages").update({"action_applied": True}).eq("id", message_id).execute()
        else:
            with self._conn() as conn:
                conn.execute("UPDATE chat_messages SET action_applied = 1 WHERE id = ?", (message_id,))

    # ---- Native Auth & Verification (SQLite + Supabase) ----

    def _public_user_dict(self, row: Dict[str, Any]) -> Dict[str, Any]:
        return {
            "id": str(row["id"]),
            "full_name": row.get("full_name") or "",
            "username": row.get("username") or "",
            "email": row["email"],
            "email_verified": bool(row.get("email_verified")),
            "pending_email": row.get("pending_email") or "",
            "created_at": str(row.get("created_at") or ""),
        }

    def _get_user_by_email(self, norm_email: str) -> Optional[Dict[str, Any]]:
        if self.use_supabase:
            res = self._supabase.table("users").select("*").eq("email", norm_email).limit(1).execute()
            return res.data[0] if res.data else None
        with self._conn() as conn:
            row = conn.execute("SELECT * FROM users WHERE email = ?", (norm_email,)).fetchone()
            return dict(row) if row else None

    def _get_user_by_id_raw(self, user_id: str) -> Optional[Dict[str, Any]]:
        if self.use_supabase:
            res = self._supabase.table("users").select("*").eq("id", user_id).limit(1).execute()
            return res.data[0] if res.data else None
        with self._conn() as conn:
            row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            return dict(row) if row else None

    def update_user_profile(self, user_id: str, full_name: str, username: str, current_password: str) -> Dict[str, Any]:
        user = self._get_user_by_id_raw(user_id)
        if not user or not verify_password(current_password, user.get("password_hash") or ""):
            raise HTTPException(status_code=401, detail="Current password is incorrect.")
        clean_name = full_name.strip()
        clean_username = username.strip().lower()
        if self.use_supabase:
            matches = self._supabase.table("users").select("id").ilike("username", clean_username).neq("id", user_id).limit(1).execute()
            duplicate = bool(matches.data)
        else:
            with self._conn() as conn:
                duplicate = bool(conn.execute(
                    "SELECT 1 FROM users WHERE username = ? COLLATE NOCASE AND id <> ? LIMIT 1",
                    (clean_username, user_id),
                ).fetchone())
        if duplicate:
            raise HTTPException(status_code=409, detail="That username is already taken.")
        updated = self._update_user_by_id(user_id, {"full_name": clean_name, "username": clean_username})
        return {"user": self._public_user_dict(updated), "access_token": create_access_token(user_id, updated["email"], clean_name)}

    def start_user_email_change(self, user_id: str, new_email: str, current_password: str) -> Dict[str, Any]:
        user = self._get_user_by_id_raw(user_id)
        if not user or not verify_password(current_password, user.get("password_hash") or ""):
            raise HTTPException(status_code=401, detail="Current password is incorrect.")
        norm_email = new_email.strip().lower()
        if norm_email == str(user.get("email") or "").lower():
            raise HTTPException(status_code=400, detail="That is already the email on your account.")
        existing = self._get_user_by_email(norm_email)
        if existing and str(existing.get("id")) != user_id:
            raise HTTPException(status_code=409, detail="An account already uses that email address.")
        code = f"{secrets.randbelow(900000) + 100000}"
        expires = (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat()
        updated = self._update_user_by_id(user_id, {
            "pending_email": norm_email,
            "email_change_code_hash": hash_verification_code("email_change", norm_email, code),
            "email_change_expires_at": expires,
        })
        return {"user": self._public_user_dict(updated), "verification_code": code, "expires_in_minutes": 15}

    def confirm_user_email_change(self, user_id: str, code: str) -> Dict[str, Any]:
        user = self._get_user_by_id_raw(user_id)
        if not user:
            raise HTTPException(status_code=404, detail="Account not found.")
        pending = str(user.get("pending_email") or "")
        if not pending:
            raise HTTPException(status_code=400, detail="Request an email change before entering a verification code.")
        try:
            expires = datetime.fromisoformat(str(user.get("email_change_expires_at") or "").replace("Z", "+00:00"))
        except ValueError:
            expires = datetime.min.replace(tzinfo=timezone.utc)
        if datetime.now(timezone.utc) > expires:
            raise HTTPException(status_code=400, detail="Verification code expired. Request the email change again.")
        clean_code = "".join(ch for ch in code if ch.isdigit())
        expected = hash_verification_code("email_change", pending, clean_code)
        if len(clean_code) != 6 or not secrets.compare_digest(str(user.get("email_change_code_hash") or ""), expected):
            raise HTTPException(status_code=400, detail="Invalid verification code.")
        collision = self._get_user_by_email(pending)
        if collision and str(collision.get("id")) != user_id:
            raise HTTPException(status_code=409, detail="An account already uses that email address.")
        updated = self._update_user_by_id(user_id, {
            "email": pending,
            "pending_email": "",
            "email_change_code_hash": "",
            "email_change_expires_at": None if self.use_supabase else "",
            "email_verified": True if self.use_supabase else 1,
        })
        return {"user": self._public_user_dict(updated), "access_token": create_access_token(user_id, pending, updated.get("full_name") or "")}

    def change_user_password(self, user_id: str, current_password: str, new_password: str) -> None:
        user = self._get_user_by_id_raw(user_id)
        if not user or not verify_password(current_password, user.get("password_hash") or ""):
            raise HTTPException(status_code=401, detail="Current password is incorrect.")
        self._update_user_by_id(user_id, {"password_hash": hash_password(new_password)})

    def _update_user_by_id(self, user_id: str, fields: Dict[str, Any]) -> Dict[str, Any]:
        fields["updated_at"] = _utc_now()
        if self.use_supabase:
            res = self._supabase.table("users").update(fields).eq("id", user_id).execute()
            if res.data:
                return res.data[0]
            fetched = self._supabase.table("users").select("*").eq("id", user_id).limit(1).execute()
            return fetched.data[0]
        set_clauses = ", ".join(f"{k} = ?" for k in fields.keys())
        values = list(fields.values()) + [user_id]
        with self._conn() as conn:
            conn.execute(f"UPDATE users SET {set_clauses} WHERE id = ?", values)
            row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            return dict(row)

    def _bind_session_projects_to_user(self, session_id: str, user_id: str) -> None:
        if not session_id or not user_id:
            return
        if self.use_supabase:
            self._supabase.table("projects").update({"user_id": user_id}).eq("owner_session_id", session_id).is_("user_id", "null").execute()
            return
        with self._conn() as conn:
            conn.execute(
                "UPDATE projects SET user_id = ? WHERE owner_session_id = ? AND (user_id IS NULL OR user_id = '')",
                (user_id, session_id),
            )

    def register_user(self, full_name: str, email: str, password: str, session_id: str = "") -> Dict[str, Any]:
        norm_email = email.strip().lower()
        clean_name = full_name.strip()
        now = _utc_now()
        pw_hash = hash_password(password)

        existing = self._get_user_by_email(norm_email)
        if existing:
            if existing.get("email_verified"):
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="An account with this email already exists. Please sign in.",
                )
            row = self._update_user_by_id(
                str(existing["id"]),
                {
                    "full_name": clean_name or existing.get("full_name", ""),
                    "password_hash": pw_hash,
                    "email_verified": True if self.use_supabase else 1,
                    "verification_code_hash": "",
                    "verification_expires_at": None if self.use_supabase else "",
                },
            )
        else:
            uid = _new_uuid()
            if self.use_supabase:
                res = self._supabase.table("users").insert(
                    {
                        "id": uid,
                        "full_name": clean_name,
                        "email": norm_email,
                        "password_hash": pw_hash,
                        "email_verified": True,
                        "verification_code_hash": "",
                        "verification_expires_at": None,
                        "created_at": now,
                        "updated_at": now,
                    }
                ).execute()
                row = res.data[0]
            else:
                with self._conn() as conn:
                    conn.execute(
                        """INSERT INTO users
                           (id, full_name, email, password_hash, email_verified, verification_code_hash,
                            verification_expires_at, created_at, updated_at)
                           VALUES (?, ?, ?, ?, 1, '', '', ?, ?)""",
                        (uid, clean_name, norm_email, pw_hash, now, now),
                    )
                    row = dict(conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone())

        if session_id:
            self._bind_session_projects_to_user(session_id, str(row["id"]))
        token = create_access_token(str(row["id"]), row["email"], row.get("full_name") or "")
        return {
            "user": self._public_user_dict(row),
            "access_token": token,
        }

    def resend_verification_code(self, email: str) -> Dict[str, Any]:
        norm_email = email.strip().lower()
        existing = self._get_user_by_email(norm_email)
        if not existing:
            raise HTTPException(status_code=404, detail="No account found for this email.")
        if existing.get("email_verified"):
            raise HTTPException(status_code=400, detail="This email is already verified. Please sign in.")
        code = f"{secrets.randbelow(900000) + 100000}"
        code_hash = hash_verification_code("verify", norm_email, code)
        expires_at = (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat()
        updated = self._update_user_by_id(
            str(existing["id"]),
            {"verification_code_hash": code_hash, "verification_expires_at": expires_at},
        )
        return {
            "user": self._public_user_dict(updated),
            "verification_code": code,
            "expires_in_minutes": 15,
        }

    def verify_user_email(self, email: str, code: str, session_id: str) -> Dict[str, Any]:
        norm_email = email.strip().lower()
        clean_code = "".join(ch for ch in code.strip() if ch.isdigit())
        if len(clean_code) != 6:
            raise HTTPException(status_code=400, detail="Please enter the 6-digit verification code.")

        ex = self._get_user_by_email(norm_email)
        if not ex:
            raise HTTPException(status_code=404, detail="No account found for this email.")
        if ex.get("email_verified"):
            self._bind_session_projects_to_user(session_id, str(ex["id"]))
            token = create_access_token(str(ex["id"]), ex["email"], ex.get("full_name") or "")
            return {"user": self._public_user_dict(ex), "access_token": token}

        expires_raw = str(ex.get("verification_expires_at") or "")
        try:
            expires_dt = datetime.fromisoformat(expires_raw.replace("Z", "+00:00"))
        except ValueError:
            expires_dt = datetime.min.replace(tzinfo=timezone.utc)
        if datetime.now(timezone.utc) > expires_dt:
            raise HTTPException(
                status_code=400,
                detail="Verification code has expired. Please request a new code.",
            )

        expected_hash = ex.get("verification_code_hash") or ""
        actual_hash = hash_verification_code("verify", norm_email, clean_code)
        if not expected_hash or actual_hash != expected_hash:
            raise HTTPException(status_code=400, detail="Invalid verification code.")

        updated = self._update_user_by_id(
            str(ex["id"]),
            {
                "email_verified": True if self.use_supabase else 1,
                "verification_code_hash": "",
                "verification_expires_at": None if self.use_supabase else "",
            },
        )
        self._bind_session_projects_to_user(session_id, str(updated["id"]))
        token = create_access_token(str(updated["id"]), updated["email"], updated.get("full_name") or "")
        return {"user": self._public_user_dict(updated), "access_token": token}

    def authenticate_user(self, email: str, password: str, session_id: str) -> Dict[str, Any]:
        settings = get_settings()
        norm_email = email.strip().lower()
        if norm_email == settings.demo_account_email.strip().lower():
            if password != settings.demo_account_password:
                raise HTTPException(status_code=401, detail="Invalid email or password.")
            return self.authenticate_demo_user(session_id)
        ex = self._get_user_by_email(norm_email)
        if not ex or not verify_password(password, ex.get("password_hash") or ""):
            raise HTTPException(status_code=401, detail="Invalid email or password.")
        if not ex.get("email_verified"):
            ex = self._update_user_by_id(
                str(ex["id"]),
                {
                    "email_verified": True if self.use_supabase else 1,
                    "verification_code_hash": "",
                    "verification_expires_at": None if self.use_supabase else "",
                },
            )
        self._bind_session_projects_to_user(session_id, str(ex["id"]))
        token = create_access_token(str(ex["id"]), ex["email"], ex.get("full_name") or "")
        return {"user": self._public_user_dict(ex), "access_token": token}

    def request_password_reset(self, email: str) -> Dict[str, Any]:
        norm_email = email.strip().lower()
        ex = self._get_user_by_email(norm_email)
        if not ex:
            raise HTTPException(status_code=404, detail="No account found for this email.")
        code = f"{secrets.randbelow(900000) + 100000}"
        code_hash = hash_verification_code("reset", norm_email, code)
        expires_at = (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat()
        self._update_user_by_id(str(ex["id"]), {"reset_code_hash": code_hash, "reset_expires_at": expires_at})
        return {"email": norm_email, "reset_code": code, "expires_in_minutes": 15}

    def confirm_password_reset(self, email: str, code: str, new_password: str) -> Dict[str, Any]:
        norm_email = email.strip().lower()
        clean_code = "".join(ch for ch in code.strip() if ch.isdigit())
        if len(clean_code) != 6:
            raise HTTPException(status_code=400, detail="Please enter the 6-digit reset verification code.")
        ex = self._get_user_by_email(norm_email)
        if not ex:
            raise HTTPException(status_code=404, detail="No account found for this email.")
        expires_raw = str(ex.get("reset_expires_at") or "")
        try:
            expires_dt = datetime.fromisoformat(expires_raw.replace("Z", "+00:00"))
        except ValueError:
            expires_dt = datetime.min.replace(tzinfo=timezone.utc)
        if datetime.now(timezone.utc) > expires_dt:
            raise HTTPException(status_code=400, detail="Reset code expired. Request a new one.")

        expected_hash = ex.get("reset_code_hash") or ""
        actual_hash = hash_verification_code("reset", norm_email, clean_code)
        if not expected_hash or actual_hash != expected_hash:
            raise HTTPException(status_code=400, detail="Invalid password reset code.")

        updated = self._update_user_by_id(
            str(ex["id"]),
            {
                "password_hash": hash_password(new_password),
                "email_verified": True if self.use_supabase else 1,
                "reset_code_hash": "",
                "reset_expires_at": None if self.use_supabase else "",
            },
        )
        return {"user": self._public_user_dict(updated)}

    def get_user_by_id(self, user_id: str) -> Optional[Dict[str, Any]]:
        if not user_id:
            return None
        if self.use_supabase:
            res = self._supabase.table("users").select("*").eq("id", user_id).limit(1).execute()
            return self._public_user_dict(res.data[0]) if res.data else None
        with self._conn() as conn:
            row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            return self._public_user_dict(dict(row)) if row else None

    def ensure_demo_account(self) -> Dict[str, Any]:
        settings = get_settings()
        demo_email = settings.demo_account_email.strip().lower()
        ex = self._get_user_by_email(demo_email)
        pw_hash = hash_password(settings.demo_account_password)
        now = _utc_now()
        if ex:
            if not ex.get("email_verified") or not verify_password(settings.demo_account_password, ex.get("password_hash") or ""):
                ex = self._update_user_by_id(
                    str(ex["id"]),
                    {
                        "full_name": settings.demo_account_name,
                        "password_hash": pw_hash,
                        "email_verified": True if self.use_supabase else 1,
                        "verification_code_hash": "",
                        "verification_expires_at": None if self.use_supabase else "",
                    },
                )
            return self._public_user_dict(ex)

        uid = _new_uuid()
        if self.use_supabase:
            res = self._supabase.table("users").insert(
                {
                    "id": uid,
                    "full_name": settings.demo_account_name,
                    "email": demo_email,
                    "password_hash": pw_hash,
                    "email_verified": True,
                    "verification_code_hash": "",
                    "verification_expires_at": None,
                    "created_at": now,
                    "updated_at": now,
                }
            ).execute()
            row = res.data[0]
        else:
            with self._conn() as conn:
                conn.execute(
                    """INSERT INTO users
                       (id, full_name, email, password_hash, email_verified, verification_code_hash,
                        verification_expires_at, created_at, updated_at)
                       VALUES (?, ?, ?, ?, 1, '', '', ?, ?)""",
                    (uid, settings.demo_account_name, demo_email, pw_hash, now, now),
                )
                row = dict(conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone())
        return self._public_user_dict(row)

    def ensure_demo_projects_seeded(self, demo_user_id: str, force_reset: bool = False) -> List[Dict[str, Any]]:
        demo_actor = {"user_id": demo_user_id, "session_id": f"judge-demo-{demo_user_id}"}
        existing = self.list_projects(demo_actor)
        if existing and not force_reset:
            return existing
        if force_reset and existing:
            for item in existing:
                if item.get("user_id") == demo_user_id:
                    if self.use_supabase:
                        self._supabase.table("projects").delete().eq("id", item["id"]).eq("user_id", demo_user_id).execute()
                    else:
                        with self._conn() as conn:
                            conn.execute("DELETE FROM projects WHERE id = ? AND user_id = ?", (item["id"], demo_user_id))

        from app.services.demo_baseline import build_demo_account_baselines

        seeded: List[Dict[str, Any]] = []
        for cat, ctx, analysis in build_demo_account_baselines():
            detail = self.save_full_analysis(
                analysis=analysis,
                actor=demo_actor,
                category=cat,
                additional_context=ctx,
                analysis_depth="standard",
                source_type="text",
                is_demo=False,
                model_used="demo-baseline-verified",
            )
            seeded.append(detail["project"])
        return seeded

    def authenticate_demo_user(self, session_id: str = "") -> Dict[str, Any]:
        del session_id
        user = self.ensure_demo_account()
        self.ensure_demo_projects_seeded(str(user["id"]), force_reset=False)
        token = create_access_token(str(user["id"]), user["email"], user.get("full_name") or "")
        return {"user": user, "access_token": token, "is_demo_account": True}

    def reset_demo_account_data(self, actor: dict) -> Dict[str, Any]:
        user = self.ensure_demo_account()
        if str(actor.get("user_id") or "") != str(user["id"]):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the Hackathon Judge Demo account can reset demo baseline data.",
            )
        seeded = self.ensure_demo_projects_seeded(str(user["id"]), force_reset=True)
        return {"reset": True, "projects_count": len(seeded)}


_repo_instance: Optional[BriefRepository] = None


def get_repository() -> BriefRepository:
    global _repo_instance
    if _repo_instance is None:
        _repo_instance = BriefRepository()
    return _repo_instance
