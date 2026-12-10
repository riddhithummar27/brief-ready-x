export type RequirementClassification = "confirmed" | "unclear" | "missing" | "contradictory";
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
