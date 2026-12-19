export type RequirementClassification = "confirmed" | "unclear" | "missing" | "assumption" | "contradictory";
export type PriorityLevel = "critical" | "high" | "medium" | "low";
export type RequirementStatus = "open" | "resolved" | "needs_review" | "archived";
export type DeliverableCategory =
  | "Frontend"
  | "Backend"
  | "Database"
  | "Integrations"
  | "Security"
  | "Testing"
  | "Deployment"
  | "Documentation";

export interface EvidenceItem {
  id?: string;
  quote: string;
  start_offset?: number | null;
  end_offset?: number | null;
  verified_in_source: boolean;
  verification_note: string;
}

export interface RequirementRecord {
  id: string;
  project_id: string;
  code: string;
  title: string;
  description: string;
  requirement_type: string;
  classification: RequirementClassification;
  priority: PriorityLevel;
  confidence: number;
  reasoning: string;
  clarification: string;
  status: RequirementStatus;
  related_requirement_codes: string[];
  conflict_pair_quote?: string | null;
  evidence_verified: boolean;
  evidence: EvidenceItem[];
  created_at: string;
  updated_at: string;
}

export interface DeliverableRecord {
  id: string;
  project_id: string;
  title: string;
  description: string;
  category: DeliverableCategory;
  source_origin: "explicitly_requested" | "ai_suggested" | "user_added";
  priority: PriorityLevel;
  completed: boolean;
  related_requirement_code?: string | null;
}

export interface ClientQuestionRecord {
  id: string;
  project_id: string;
  question_text: string;
  reason: string;
  related_requirement_code?: string | null;
  priority: PriorityLevel;
  expected_response_type: string;
  status: "pending" | "sent" | "answered" | "dismissed";
  client_answer: string;
}

export interface RiskRecord {
  id: string;
  project_id: string;
  name: string;
  category: string;
  severity: "critical" | "high" | "medium" | "low";
  reason: string;
  potential_impact: string;
  recommended_action: string;
  related_requirement_code?: string | null;
  is_source_supported: boolean;
  status: string;
}

export interface DependencyRecord {
  id: string;
  project_id: string;
  source_node: string;
  target_node: string;
  dependency_type: "functional" | "technical" | "integration" | "blocker";
  origin: "explicit" | "ai_inferred";
  explanation: string;
  is_blocker: boolean;
}

export interface BriefSection {
  id: string;
  title: string;
  content: string;
  order: number;
}

export interface CompletenessCategoryScore {
  category: string;
  score: number;
  weight: number;
  details: string;
  missing_items: string[];
}

export interface CompletenessReport {
  score: number;
  explanation: string;
  categories: CompletenessCategoryScore[];
  recommended_next_actions: string[];
}

export interface AgentCouncilMember {
  agent_id: string;
  name: string;
  role: string;
  status: string;
  findings_count: number;
  summary: string;
  highlights: string[];
  validation_note: string;
  duration_seconds: number;
}

export interface ProjectSummary {
  id: string;
  name: string;
  category: string;
  summary: string;
  status: string;
  is_demo: boolean;
  completeness_score: number;
  completeness_explanation: string;
  completeness_breakdown: CompletenessReport;
  brief_sections: BriefSection[];
  unresolved_questions_count?: number;
  risk_level?: string;
  created_at: string;
  updated_at: string;
}

export interface BriefVersionRecord {
  id: string;
  project_id: string;
  version_number: number;
  brief_snapshot: BriefSection[];
  requirements_snapshot: RequirementRecord[];
  change_summary: string;
  created_at: string;
}

export interface ProjectTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  clarification_focus: string[];
}

export interface DemoScenario {
  id: string;
  number: number;
  title: string;
  project_name: string;
  category: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  summary: string;
  testing_purpose: string[];
  raw_request: string;
  additional_context: string;
}

export interface ClientShareLinkRecord {
  id: string;
  project_id: string;
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
  status: "active" | "expired" | "revoked";
}

export interface ProjectDecisionRecord {
  id: string;
  project_id: string;
  decision_type: "question_answered" | "requirements_approved" | string;
  subject: string;
  decision_text: string;
  actor_name: string;
  actor_email: string;
  created_at: string;
}

export interface AnalyzeEmailDeliveryResult {
  sent: boolean;
  delivery_status: string;
  recipient: string;
  share_url: string;
  subject: string;
  message: string;
}

export interface ProjectDetail {
  project: ProjectSummary;
  original_request: {
    id: string;
    raw_text: string;
    additional_context: string;
    analysis_depth: string;
    source_type: string;
    original_filename?: string | null;
    created_at: string;
  } | null;
  latest_analysis: {
    id: string;
    model_used: string;
    status: string;
    stage_timings: Record<string, number>;
    created_at: string;
  } | null;
  requirements: RequirementRecord[];
  deliverables: DeliverableRecord[];
  client_questions: ClientQuestionRecord[];
  risks: RiskRecord[];
  dependencies: DependencyRecord[];
  versions: BriefVersionRecord[];
  agent_council?: AgentCouncilMember[];
  activity?: NotificationRecord[];
  collaboration?: CollaborationState;
  blueprint?: ProjectBlueprint | null;
  email_delivery?: AnalyzeEmailDeliveryResult;
}

export interface EmailOutreachRecord {
  id: string;
  mode: "initial" | "followup";
  recipient: string;
  subject: string;
  sent: boolean;
  delivery_status: string;
  provider: string;
  unanswered_count: number;
  sent_at: string;
}

export interface CollaborationState {
  client_email: string;
  client_name: string;
  reminder_hours: number;
  auto_followup_enabled: boolean;
  last_sent_at?: string | null;
  next_followup_at?: string | null;
  followup_count: number;
  followup_due?: boolean;
  email_history: EmailOutreachRecord[];
  approved_requirement_codes: string[];
  approved_by_client_at?: string | null;
  client_approval_note?: string;
  scope_baselines?: ScopeBaseline[];
}

export interface ScopeBaseline {
  id: string;
  version: number;
  frozen_at: string;
  frozen_by: string;
  requirement_codes: string[];
  requirements: Array<{ code: string; title: string; description: string }>;
}

export interface PublicRequirementReviewItem {
  code: string;
  title: string;
  description: string;
  classification: RequirementClassification;
  priority: PriorityLevel;
  status: RequirementStatus;
  clarification: string;
}

export interface ScopeChangeAlert {
  name: string;
  category: string;
  severity: string;
  reason: string;
  potential_impact: string;
  recommended_action: string;
  related_requirement_code?: string | null;
}

export interface ProposedAction {
  action_type: string;
  summary: string;
  payload: Record<string, unknown>;
}

export interface ChatMessageRecord {
  id: string;
  conversation_id: string;
  project_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  proposed_action?: ProposedAction | null;
  action_applied: boolean;
  created_at: string;
}

export interface NotificationRecord {
  id: string;
  project_id: string;
  event_type: string;
  title: string;
  detail: string;
  severity: "info" | "success" | "warning" | "error";
  is_read: boolean;
  created_at: string;
}

export interface TechStackRecommendation {
  layer: string;
  recommended_tech: string;
  alternatives: string[];
  rationale: string;
  requirement_codes: string[];
}

export interface ArchitectureNode {
  id: string;
  label: string;
  layer: string;
  tech: string;
  description: string;
}

export interface ArchitectureEdge {
  source: string;
  target: string;
  protocol: string;
  label: string;
}

export interface DatabaseColumn {
  name: string;
  data_type: string;
  constraints: string;
  notes: string;
}

export interface DatabaseTable {
  name: string;
  purpose: string;
  related_requirement_codes: string[];
  columns: DatabaseColumn[];
  relationships: string[];
}

export interface RoadmapTask {
  id: string;
  title: string;
  description: string;
  related_requirement_codes: string[];
  estimated_hours: number;
  priority: PriorityLevel;
  acceptance_criteria: string;
  status?: "todo" | "in_progress" | "complete";
}

export interface DevelopmentModule {
  module_name: string;
  phase: string;
  objective: string;
  tasks: RoadmapTask[];
  dependencies: string[];
}

export interface MilestoneEstimate {
  phase: string;
  title: string;
  duration_weeks: number;
  deliverables: string[];
  exit_criteria: string;
}

export interface EffortEstimation {
  overall_complexity: string;
  total_estimated_hours: number;
  estimated_duration_weeks: number;
  recommended_team: string;
  client_deadline_note: string;
  assumptions: string[];
  milestones: MilestoneEstimate[];
}

export interface ApiIntegrationSpec {
  name: string;
  category: string;
  direction: string;
  purpose: string;
  auth_method: string;
  endpoints_or_events: string[];
  related_requirement_codes: string[];
  is_blocking_decision: boolean;
}

export interface TechnicalFeasibilityItem {
  area: string;
  severity: PriorityLevel;
  challenge: string;
  impact: string;
  mitigation: string;
  prerequisite_decision: string;
}

export interface DevelopmentReadinessReport {
  readiness_status: string;
  readiness_score: number;
  confirmed_count: number;
  approved_count: number;
  unresolved_blockers_count: number;
  executive_summary: string;
  approved_requirements_summary: string[];
  pre_dev_checklist: string[];
  blocking_decisions: string[];
}

export interface ProjectBlueprint {
  project_id: string;
  project_name: string;
  domain_summary: string;
  tech_stack: TechStackRecommendation[];
  architecture_nodes: ArchitectureNode[];
  architecture_edges: ArchitectureEdge[];
  architecture_mermaid: string;
  database_tables: DatabaseTable[];
  er_mermaid: string;
  modules: DevelopmentModule[];
  effort: EffortEstimation;
  api_integrations: ApiIntegrationSpec[];
  feasibility: TechnicalFeasibilityItem[];
  readiness_report: DevelopmentReadinessReport;
  generated_at: string;
  model_used: string;
}
