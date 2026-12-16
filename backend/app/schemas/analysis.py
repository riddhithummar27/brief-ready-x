"""Strict Pydantic v2 schemas for the 9-stage AI Intelligence Engine and REST API."""

from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Any, Dict, Iterable, List, Optional

from pydantic import BaseModel, Field, field_validator


class RequirementClassification(str, Enum):
    CONFIRMED = "confirmed"
    UNCLEAR = "unclear"
    MISSING = "missing"
    ASSUMPTION = "assumption"
    CONTRADICTORY = "contradictory"


class PriorityLevel(str, Enum):
    CRITICAL = "critical"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"


class RequirementStatus(str, Enum):
    OPEN = "open"
    RESOLVED = "resolved"
    NEEDS_REVIEW = "needs_review"
    ARCHIVED = "archived"


class DeliverableCategory(str, Enum):
    FRONTEND = "Frontend"
    BACKEND = "Backend"
    DATABASE = "Database"
    INTEGRATIONS = "Integrations"
    SECURITY = "Security"
    TESTING = "Testing"
    DEPLOYMENT = "Deployment"
    DOCUMENTATION = "Documentation"


class DeliverableOrigin(str, Enum):
    EXPLICITLY_REQUESTED = "explicitly_requested"
    AI_SUGGESTED = "ai_suggested"
    USER_ADDED = "user_added"


class RiskSeverity(str, Enum):
    CRITICAL = "critical"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"


class DependencyType(str, Enum):
    FUNCTIONAL = "functional"
    TECHNICAL = "technical"
    INTEGRATION = "integration"
    BLOCKER = "blocker"


class DependencyOrigin(str, Enum):
    EXPLICIT = "explicit"
    AI_INFERRED = "ai_inferred"


class AnalysisDepth(str, Enum):
    RAPID = "rapid"
    STANDARD = "standard"
    DEEP = "deep"


class ExportFormat(str, Enum):
    PDF = "pdf"
    DOCX = "docx"
    JSON = "json"
    MARKDOWN = "markdown"
    TXT = "txt"


class EvidenceItem(BaseModel):
    id: Optional[str] = None
    quote: str = Field(..., min_length=1)
    start_offset: Optional[int] = None
    end_offset: Optional[int] = None
    verified_in_source: bool = False
    verification_note: str = ""


class RequirementItem(BaseModel):
    id: str = Field(..., description="Unique requirement ID or code like REQ-001")
    code: Optional[str] = None
    title: str = Field(..., min_length=2, max_length=200)
    description: str = Field(..., min_length=4)
    requirement_type: str = Field(default="functional")
    classification: RequirementClassification
    evidence: List[EvidenceItem] = Field(default_factory=list)
    reasoning: str = Field(..., min_length=4)
    priority: PriorityLevel = PriorityLevel.MEDIUM
    confidence: float = Field(default=0.8, ge=0.0, le=1.0)
    clarification: str = ""
    status: RequirementStatus = RequirementStatus.OPEN
    related_requirement_codes: List[str] = Field(default_factory=list)
    conflict_pair_quote: Optional[str] = None
    evidence_verified: bool = False

    @field_validator("confidence")
    @classmethod
    def round_confidence(cls, v: float) -> float:
        return round(float(v), 2)


class RequirementsBucket(BaseModel):
    confirmed: List[RequirementItem] = Field(default_factory=list)
    unclear: List[RequirementItem] = Field(default_factory=list)
    missing: List[RequirementItem] = Field(default_factory=list)
    assumption: List[RequirementItem] = Field(default_factory=list)
    contradictory: List[RequirementItem] = Field(default_factory=list)


def _coerce_enum_token(val: Any, valid: Iterable[str], aliases: Dict[str, str], default: str) -> str:
    if not isinstance(val, str):
        return val
    # Split pipe/slash/comma composite values like "Frontend | Backend" or "Integrations / AI"
    raw = val.strip()
    parts = [p.strip() for p in raw.replace("/", "|").replace(",", "|").split("|") if p.strip()]
    valid_map = {v.lower(): v for v in valid}
    for part in [raw, *parts]:
        low = part.lower()
        if low in valid_map:
            return valid_map[low]
        if low in aliases:
            return aliases[low]
    for word in raw.lower().replace("|", " ").replace("/", " ").split():
        if word in valid_map:
            return valid_map[word]
        if word in aliases:
            return aliases[word]
    return default


class DeliverableItem(BaseModel):
    id: Optional[str] = None
    title: str = Field(..., min_length=2, max_length=200)
    description: str = ""
    category: DeliverableCategory = DeliverableCategory.FRONTEND
    source_origin: DeliverableOrigin = DeliverableOrigin.AI_SUGGESTED
    priority: PriorityLevel = PriorityLevel.MEDIUM
    completed: bool = False
    related_requirement_code: Optional[str] = None

    @field_validator("category", mode="before")
    @classmethod
    def coerce_category(cls, v: Any) -> Any:
        return _coerce_enum_token(
            v,
            [c.value for c in DeliverableCategory],
            {
                "ui": "Frontend",
                "ux": "Frontend",
                "api": "Backend",
                "infra": "Deployment",
                "infrastructure": "Deployment",
                "devops": "Deployment",
                "ai": "Integrations",
                "qa": "Testing",
                "test": "Testing",
                "auth": "Security",
                "compliance": "Security",
                "design": "Documentation",
            },
            "Backend",
        )

    @field_validator("source_origin", mode="before")
    @classmethod
    def coerce_origin(cls, v: Any) -> Any:
        return _coerce_enum_token(
            v,
            [o.value for o in DeliverableOrigin],
            {"explicit": "explicitly_requested", "suggested": "ai_suggested"},
            "ai_suggested",
        )

    @field_validator("priority", mode="before")
    @classmethod
    def coerce_priority(cls, v: Any) -> Any:
        return _coerce_enum_token(v, [p.value for p in PriorityLevel], {}, "medium")


class ClientQuestionItem(BaseModel):
    id: Optional[str] = None
    question_text: str = Field(..., min_length=5)
    reason: str = ""
    related_requirement_code: Optional[str] = None
    priority: PriorityLevel = PriorityLevel.HIGH
    expected_response_type: str = "decision"
    status: str = "pending"
    client_answer: str = ""

    @field_validator("priority", mode="before")
    @classmethod
    def coerce_priority(cls, v: Any) -> Any:
        return _coerce_enum_token(v, [p.value for p in PriorityLevel], {}, "high")


class RiskItem(BaseModel):
    id: Optional[str] = None
    name: str = Field(..., min_length=2, max_length=200)
    category: str = "scope_expansion"
    severity: RiskSeverity = RiskSeverity.MEDIUM
    reason: str = ""
    potential_impact: str = ""
    recommended_action: str = ""
    related_requirement_code: Optional[str] = None
    is_source_supported: bool = False
    status: str = "open"

    @field_validator("severity", mode="before")
    @classmethod
    def coerce_severity(cls, v: Any) -> Any:
        return _coerce_enum_token(v, [s.value for s in RiskSeverity], {}, "medium")


class DependencyItem(BaseModel):
    id: Optional[str] = None
    source_node: str = Field(..., min_length=2)
    target_node: str = Field(..., min_length=2)
    dependency_type: DependencyType = DependencyType.TECHNICAL
    origin: DependencyOrigin = DependencyOrigin.AI_INFERRED
    explanation: str = ""
    is_blocker: bool = False

    @field_validator("dependency_type", mode="before")
    @classmethod
    def coerce_dep_type(cls, v: Any) -> Any:
        return _coerce_enum_token(
            v,
            [d.value for d in DependencyType],
            {"security": "technical", "infrastructure": "technical", "business": "functional"},
            "technical",
        )

    @field_validator("origin", mode="before")
    @classmethod
    def coerce_dep_origin(cls, v: Any) -> Any:
        return _coerce_enum_token(
            v,
            [o.value for o in DependencyOrigin],
            {"explicitly_requested": "explicit", "ai_suggested": "ai_inferred"},
            "ai_inferred",
        )


class CompletenessCategoryScore(BaseModel):
    category: str
    score: int = Field(..., ge=0, le=100)
    weight: float
    details: str
    missing_items: List[str] = Field(default_factory=list)


class CompletenessReport(BaseModel):
    score: int = Field(..., ge=0, le=100)
    explanation: str
    categories: List[CompletenessCategoryScore] = Field(default_factory=list)
    recommended_next_actions: List[str] = Field(default_factory=list)


class BriefSection(BaseModel):
    id: str
    title: str
    content: str
    order: int


class AgentCouncilMember(BaseModel):
    agent_id: str
    name: str
    role: str
    status: str = "completed"
    findings_count: int = 0
    summary: str
    highlights: List[str] = Field(default_factory=list)
    validation_note: str = ""
    duration_seconds: float = 0.0


class StructuredAnalysisOutput(BaseModel):
    """Complete validated output produced by the 9-stage intelligence pipeline."""

    project_name: str
    project_summary: str
    original_request: str
    requirements: RequirementsBucket
    deliverables: List[DeliverableItem] = Field(default_factory=list)
    client_questions: List[ClientQuestionItem] = Field(default_factory=list)
    risks: List[RiskItem] = Field(default_factory=list)
    dependencies: List[DependencyItem] = Field(default_factory=list)
    completeness: CompletenessReport
    brief_sections: List[BriefSection] = Field(default_factory=list)
    agent_council: List[AgentCouncilMember] = Field(default_factory=list)
    stage_timings: Dict[str, float] = Field(default_factory=dict)


# ---- Request / Mutation DTOs ----

class ProjectCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=160)
    category: str = Field(default="Web Application", max_length=80)
    summary: str = Field(default="", max_length=2000)


class ProjectUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=160)
    status: Optional[str] = Field(default=None, pattern="^(active|analyzed|draft|archived)$")


class AnalyzeTextRequest(BaseModel):
    project_name: str = Field(..., min_length=2, max_length=160)
    project_category: str = Field(default="Web Application", max_length=80)
    request_text: str = Field(..., min_length=15, max_length=80_000)
    additional_context: str = Field(default="", max_length=10_000)
    analysis_depth: AnalysisDepth = AnalysisDepth.STANDARD
    client_email: str = Field(default="", max_length=254)
    custom_email_note: str = Field(default="", max_length=2_000)
    custom_email_subject: str = Field(default="", max_length=240)
    portal_base_url: str = Field(default="http://localhost:3000", max_length=500)
    send_client_email: bool = False


class RequirementCreateRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    description: str = Field(..., min_length=3)
    requirement_type: str = "functional"
    classification: RequirementClassification = RequirementClassification.CONFIRMED
    priority: PriorityLevel = PriorityLevel.MEDIUM
    reasoning: str = "Added manually by project lead."
    clarification: str = ""
    evidence_quote: Optional[str] = None


class RequirementUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=200)
    description: Optional[str] = None
    classification: Optional[RequirementClassification] = None
    priority: Optional[PriorityLevel] = None
    status: Optional[RequirementStatus] = None
    reasoning: Optional[str] = None
    clarification: Optional[str] = None
    confidence: Optional[float] = Field(default=None, ge=0.0, le=1.0)


class DeliverableCreateRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    description: str = ""
    category: DeliverableCategory = DeliverableCategory.FRONTEND
    priority: PriorityLevel = PriorityLevel.MEDIUM
    related_requirement_code: Optional[str] = None


class DeliverableUpdateRequest(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    category: Optional[DeliverableCategory] = None
    priority: Optional[PriorityLevel] = None
    completed: Optional[bool] = None


class QuestionCreateRequest(BaseModel):
    question_text: str = Field(..., min_length=5)
    reason: str = ""
    related_requirement_code: Optional[str] = None
    priority: PriorityLevel = PriorityLevel.HIGH
    expected_response_type: str = "decision"


class QuestionUpdateRequest(BaseModel):
    question_text: Optional[str] = None
    reason: Optional[str] = None
    priority: Optional[PriorityLevel] = None
    status: Optional[str] = None
    client_answer: Optional[str] = None


class BriefUpdateRequest(BaseModel):
    sections: List[BriefSection]
    summary: Optional[str] = None
    create_version: bool = False
    change_summary: str = "Manual brief edit"


class VersionCreateRequest(BaseModel):
    change_summary: str = Field(default="Saved brief snapshot", min_length=2, max_length=300)


class ProposedAction(BaseModel):
    action_type: str = Field(
        ...,
        description="add_requirement | update_requirement | create_question | add_deliverable | resolve_decision | improve_brief_section",
    )
    summary: str
    payload: Dict[str, Any] = Field(default_factory=dict)


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    conversation_id: Optional[str] = None
    active_section: Optional[str] = None


class ChatActionApplyRequest(BaseModel):
    message_id: str
    action: ProposedAction


class ImpactPreviewRequest(BaseModel):
    proposed_change: str = Field(..., min_length=3, max_length=1500)
    target_requirement_code: Optional[str] = Field(default=None, max_length=40)


class ExportRequest(BaseModel):
    format: ExportFormat = ExportFormat.PDF
    include_original_request: bool = True
    report_type: str = Field(default="brief", pattern="^(brief|clarification|checklist|risk)$")


class PublicClarificationAnswer(BaseModel):
    question_id: str
    client_answer: str = Field(..., min_length=1, max_length=4000)


class PublicClarificationSubmitRequest(BaseModel):
    answers: List[PublicClarificationAnswer] = Field(..., min_length=1)
    client_name: str = Field(default="", max_length=120)
    client_email: str = Field(default="", max_length=200)


class ProjectShareLinkCreateRequest(BaseModel):
    expires_in_days: int = Field(default=30, ge=1, le=365)


class RiskUpdateRequest(BaseModel):
    status: Optional[str] = None
    recommended_action: Optional[str] = None
    severity: Optional[RiskSeverity] = None


class SmtpConfigOverride(BaseModel):
    smtp_host: str = Field(default="", max_length=160)
    smtp_port: int = Field(default=587, ge=1, le=65535)
    smtp_user: str = Field(default="", max_length=200)
    smtp_pass: str = Field(default="", max_length=200)
    smtp_from: str = Field(default="", max_length=200)


class CollaborationEmailComposeRequest(BaseModel):
    client_email: str = Field(..., min_length=5, max_length=200)
    client_name: str = Field(default="", max_length=120)
    mode: str = Field(default="initial", pattern="^(initial|followup)$")
    portal_base_url: str = Field(default="http://localhost:3000", max_length=300)
    custom_note: str = Field(default="", max_length=2000)


class CollaborationEmailSendRequest(BaseModel):
    idempotency_key: str = Field(default="", min_length=0, max_length=80, pattern=r"^[A-Za-z0-9._:-]*$")
    client_email: str = Field(..., min_length=5, max_length=200)
    client_name: str = Field(default="", max_length=120)
    subject: Optional[str] = Field(default=None, max_length=250)
    body_text: Optional[str] = Field(default=None, max_length=20_000)
    body_html: Optional[str] = Field(default=None, max_length=40_000)
    mode: str = Field(default="initial", pattern="^(initial|followup)$")
    reminder_hours: int = Field(default=48, ge=1, le=720)
    auto_followup_enabled: bool = True
    portal_base_url: str = Field(default="http://localhost:3000", max_length=300)
    share_url: Optional[str] = Field(default=None, max_length=1000)
    custom_note: str = Field(default="", max_length=2000)
    smtp_override: Optional[SmtpConfigOverride] = None


class CollaborationSettingsRequest(BaseModel):
    client_email: Optional[str] = Field(default=None, max_length=200)
    client_name: Optional[str] = Field(default=None, max_length=120)
    reminder_hours: Optional[int] = Field(default=None, ge=1, le=720)
    auto_followup_enabled: Optional[bool] = None


class PublicRequirementApprovalRequest(BaseModel):
    client_name: str = Field(default="", max_length=120)
    client_email: str = Field(default="", max_length=200)
    approved_codes: List[str] = Field(default_factory=list)
    approval_note: str = Field(default="", max_length=2000)


class FollowupGenerateRequest(BaseModel):
    focus_note: str = Field(default="", max_length=1000)


class TechStackRecommendation(BaseModel):
    layer: str
    recommended_tech: str
    alternatives: List[str] = Field(default_factory=list)
    rationale: str
    requirement_codes: List[str] = Field(default_factory=list)


class ArchitectureNode(BaseModel):
    id: str
    label: str
    layer: str = "api"  # client | edge | api | data | external
    tech: str = ""
    description: str = ""


class ArchitectureEdge(BaseModel):
    source: str
    target: str
    protocol: str = "HTTPS / REST"
    label: str = ""


class DatabaseColumn(BaseModel):
    name: str
    data_type: str
    constraints: str = ""
    notes: str = ""


class DatabaseTable(BaseModel):
    name: str
    purpose: str
    related_requirement_codes: List[str] = Field(default_factory=list)
    columns: List[DatabaseColumn] = Field(default_factory=list)
    relationships: List[str] = Field(default_factory=list)


class RoadmapTask(BaseModel):
    id: str
    title: str
    description: str
    related_requirement_codes: List[str] = Field(default_factory=list)
    estimated_hours: int = Field(default=8, ge=1, le=500)
    priority: PriorityLevel = PriorityLevel.MEDIUM
    acceptance_criteria: str = ""
    status: str = Field(default="todo", pattern="^(todo|in_progress|complete)$")


class DevelopmentModule(BaseModel):
    module_name: str
    phase: str
    objective: str
    tasks: List[RoadmapTask] = Field(default_factory=list)
    dependencies: List[str] = Field(default_factory=list)


class MilestoneEstimate(BaseModel):
    phase: str
    title: str
    duration_weeks: float = Field(default=1.0, ge=0.5, le=52.0)
    deliverables: List[str] = Field(default_factory=list)
    exit_criteria: str = ""


class EffortEstimation(BaseModel):
    overall_complexity: str = "Medium"  # Low | Medium | High | Very High
    total_estimated_hours: int = 0
    estimated_duration_weeks: float = 2.0
    recommended_team: str = "2 Full-Stack Engineers, 1 QA/DevOps"
    client_deadline_note: str = "Target deadline not specified by client; timeline reflects engineering effort only."
    assumptions: List[str] = Field(default_factory=list)
    milestones: List[MilestoneEstimate] = Field(default_factory=list)


class ApiIntegrationSpec(BaseModel):
    name: str
    category: str
    direction: str = "Outbound API"  # Internal REST | Outbound API | Webhook | Event Stream
    purpose: str
    auth_method: str = "API Key / OAuth2"
    endpoints_or_events: List[str] = Field(default_factory=list)
    related_requirement_codes: List[str] = Field(default_factory=list)
    is_blocking_decision: bool = False


class TechnicalFeasibilityItem(BaseModel):
    area: str
    severity: PriorityLevel = PriorityLevel.MEDIUM
    challenge: str
    impact: str
    mitigation: str
    prerequisite_decision: str = ""


class DevelopmentReadinessReport(BaseModel):
    readiness_status: str = "Conditional — Pending Clarifications"
    readiness_score: int = 0
    confirmed_count: int = 0
    approved_count: int = 0
    unresolved_blockers_count: int = 0
    executive_summary: str = ""
    approved_requirements_summary: List[str] = Field(default_factory=list)
    pre_dev_checklist: List[str] = Field(default_factory=list)
    blocking_decisions: List[str] = Field(default_factory=list)


class ProjectBlueprint(BaseModel):
    project_id: str
    project_name: str
    domain_summary: str = ""
    tech_stack: List[TechStackRecommendation] = Field(default_factory=list)
    architecture_nodes: List[ArchitectureNode] = Field(default_factory=list)
    architecture_edges: List[ArchitectureEdge] = Field(default_factory=list)
    architecture_mermaid: str = ""
    database_tables: List[DatabaseTable] = Field(default_factory=list)
    er_mermaid: str = ""
    modules: List[DevelopmentModule] = Field(default_factory=list)
    effort: EffortEstimation = Field(default_factory=EffortEstimation)
    api_integrations: List[ApiIntegrationSpec] = Field(default_factory=list)
    feasibility: List[TechnicalFeasibilityItem] = Field(default_factory=list)
    readiness_report: DevelopmentReadinessReport = Field(default_factory=DevelopmentReadinessReport)
    generated_at: str = ""
    model_used: str = ""


class BlueprintGenerateRequest(BaseModel):
    preferred_stack: str = Field(default="", max_length=300)
    team_size: int = Field(default=3, ge=1, le=25)
    focus_notes: str = Field(default="", max_length=1000)


class BlueprintUpdateRequest(BaseModel):
    blueprint: ProjectBlueprint


class BlueprintExportRequest(BaseModel):
    format: str = Field(default="pdf", pattern="^(pdf|markdown|json)$")
