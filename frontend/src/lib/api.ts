import { AuthUser, clearAuthSession, getAuthHeader, getOrCreateSessionId, getSupabaseClient } from "./session";
import type {
  BriefSection,
  BriefVersionRecord,
  ChatMessageRecord,
  ClientQuestionRecord,
  CollaborationState,
  DeliverableRecord,
  NotificationRecord,
  ProjectBlueprint,
  ProjectDetail,
  ProjectSummary,
  ProposedAction,
  PublicRequirementReviewItem,
  RequirementRecord,
  RiskRecord,
  ScopeChangeAlert,
  ClientShareLinkRecord,
  ProjectDecisionRecord,
  ProjectTemplate,
  ScopeBaseline,
} from "@/types/brief";

function resolveApiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  // Server runtime (Next.js SSR / Route Handlers / Server Actions):
  // Read Vercel Service Binding (`BACKEND_INTERNAL_URL`) injected at runtime.
  if (typeof window === "undefined") {
    const boundOrConfigured =
      process.env.BACKEND_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL;
    if (boundOrConfigured) {
      return new URL(normalizedPath, boundOrConfigured).toString();
    }
    return `http://localhost:8000${normalizedPath}`;
  }

  // Browser runtime:
  // If NEXT_PUBLIC_API_URL is explicitly set (e.g. standalone local dev), use it.
  // Under Vercel Services / single-origin deployment, use relative `/api/...` paths.
  const publicBase = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/+$/, "");
  return publicBase ? `${publicBase}${normalizedPath}` : normalizedPath;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function buildHeaders(isFormData = false): Promise<Record<string, string>> {
  const auth = await getAuthHeader();
  const headers: Record<string, string> = {
    "X-Session-Id": getOrCreateSessionId(),
    ...auth,
  };
  if (!isFormData) {
    headers["Content-Type"] = "application/json";
  }
  return headers;
}

async function fetchWithAuthRecovery(
  path: string,
  init: RequestInit = {},
  isFormData = false
): Promise<Response> {
  const headers = await buildHeaders(isFormData);
  let res = await fetch(resolveApiUrl(path), {
    ...init,
    headers: {
      ...headers,
      ...(init.headers as Record<string, string> | undefined),
    },
  });
  if (res.status === 401 && headers.Authorization) {
    clearAuthSession();
    try {
      await getSupabaseClient()?.auth.signOut();
    } catch {
      /* ignore signOut error */
    }
    if (!path.startsWith("/api/auth/")) {
      const retryHeaders = await buildHeaders(isFormData);
      delete retryHeaders.Authorization;
      res = await fetch(resolveApiUrl(path), {
        ...init,
        headers: {
          ...retryHeaders,
          ...(init.headers as Record<string, string> | undefined),
        },
      });
    }
  }
  return res;
}

async function request<T>(path: string, init: RequestInit = {}, isFormData = false): Promise<T> {
  const res = await fetchWithAuthRecovery(path, init, isFormData);
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    const text = await res.text();
    try {
      const data = JSON.parse(text);
      const detail = data.detail || data.message;
      if (typeof detail === "string") msg = detail;
      else if (Array.isArray(detail)) {
        msg = detail.map((item: { msg?: string }) => item.msg || "Invalid input").join("; ");
      }
    } catch {
      if (text) msg = text;
    }
    throw new ApiError(msg, res.status);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  health: () =>
    request<{
      status: string;
      groq_configured?: boolean;
      gemini_configured: boolean;
      ai_configured?: boolean;
      active_ai_provider?: string;
      active_ai_model?: string | null;
      supabase_configured: boolean;
      persistence_mode: string;
    }>("/api/health"),

  listProjects: () => request<{ projects: ProjectSummary[]; session_id: string }>("/api/projects"),

  createProject: (body: { name: string; category?: string; summary?: string }) =>
    request<{ project: ProjectSummary; session_id: string }>("/api/projects", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  getProject: (projectId: string) => request<ProjectDetail>(`/api/projects/${projectId}`),

  listProjectTemplates: () => request<{ templates: ProjectTemplate[] }>("/api/project-templates"),

  listDemoScenarios: () =>
    request<{ scenarios: import("@/types/brief").DemoScenario[] }>("/api/demo-scenarios"),

  demoLogin: () =>
    request<{
      user: AuthUser;
      access_token: string;
      is_demo_account: boolean;
      message: string;
    }>("/api/auth/demo-login", {
      method: "POST",
    }),

  resetDemoData: () =>
    request<{ reset: boolean; projects_count: number; message: string }>("/api/auth/demo-reset", {
      method: "POST",
    }),

  listClientShareLinks: (projectId: string) =>
    request<{ links: ClientShareLinkRecord[] }>(`/api/projects/${projectId}/questions/share-links`),

  revokeClientShareLink: (projectId: string, linkId: string) =>
    request<{ link: { id: string; revoked_at: string; status: string } }>(
      `/api/projects/${projectId}/questions/share-links/${linkId}`, { method: "DELETE" }
    ),

  listProjectDecisions: (projectId: string) =>
    request<{ decisions: ProjectDecisionRecord[] }>(`/api/projects/${projectId}/decisions`),

  compareVersions: (projectId: string, baseVersionId: string, targetVersionId: string) =>
    request<{
      scope_summary: string;
      base_version: { id: string; version_number: number; change_summary: string };
      target_version: { id: string; version_number: number; change_summary: string };
      added: RequirementRecord[];
      removed: RequirementRecord[];
      changed: Array<{ code: string; title: string; changes: Record<string, { before: unknown; after: unknown }> }>;
      section_changes: Array<{ id: string; title: string; change: "added" | "removed" | "updated" }>;
    }>(`/api/projects/${projectId}/versions/compare?base_version_id=${encodeURIComponent(baseVersionId)}&target_version_id=${encodeURIComponent(targetVersionId)}`),

  updateProject: (projectId: string, body: { name?: string; status?: string }) =>
    request<{ project: ProjectSummary }>(`/api/projects/${projectId}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  duplicateProject: (projectId: string) =>
    request<ProjectDetail>(`/api/projects/${projectId}/duplicate`, { method: "POST" }),

  deleteProject: (projectId: string) => request<void>(`/api/projects/${projectId}`, { method: "DELETE" }),

  analyzeProject: async (payload: {
    projectName: string;
    projectCategory: string;
    requestText: string;
    additionalContext?: string;
    analysisDepth?: string;
    clientEmail?: string;
    customEmailNote?: string;
    customEmailSubject?: string;
    portalBaseUrl?: string;
    sendClientEmail?: boolean;
    file?: File | null;
  }): Promise<ProjectDetail> => {
    const portalBase =
      payload.portalBaseUrl ||
      (typeof window !== "undefined" ? window.location.origin : "http://localhost:3000");

    if (payload.file) {
      const form = new FormData();
      form.append("project_name", payload.projectName);
      form.append("project_category", payload.projectCategory);
      form.append("request_text", payload.requestText);
      form.append("additional_context", payload.additionalContext || "");
      form.append("analysis_depth", payload.analysisDepth || "standard");
      form.append("client_email", payload.clientEmail || "");
      form.append("custom_email_note", payload.customEmailNote || "");
      form.append("custom_email_subject", payload.customEmailSubject || "");
      form.append("portal_base_url", portalBase);
      form.append("send_client_email", String(Boolean(payload.sendClientEmail)));
      form.append("file", payload.file);
      return request<ProjectDetail>("/api/analyze", { method: "POST", body: form }, true);
    }
    return request<ProjectDetail>("/api/analyze", {
      method: "POST",
      body: JSON.stringify({
        project_name: payload.projectName,
        project_category: payload.projectCategory,
        request_text: payload.requestText,
        additional_context: payload.additionalContext || "",
        analysis_depth: payload.analysisDepth || "standard",
        client_email: payload.clientEmail || "",
        custom_email_note: payload.customEmailNote || "",
        custom_email_subject: payload.customEmailSubject || "",
        portal_base_url: portalBase,
        send_client_email: Boolean(payload.sendClientEmail),
      }),
    });
  },

  createRequirement: (projectId: string, body: Record<string, unknown>) =>
    request<{ requirement: RequirementRecord }>(`/api/projects/${projectId}/requirements`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  updateRequirement: (requirementId: string, body: Record<string, unknown>) =>
    request<{ requirement: RequirementRecord }>(`/api/requirements/${requirementId}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  deleteRequirement: (requirementId: string) =>
    request<void>(`/api/requirements/${requirementId}`, { method: "DELETE" }),

  createDeliverable: (projectId: string, body: Record<string, unknown>) =>
    request<{ deliverable: DeliverableRecord }>(`/api/projects/${projectId}/deliverables`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  updateDeliverable: (deliverableId: string, body: Record<string, unknown>) =>
    request<{ deliverable: DeliverableRecord }>(`/api/deliverables/${deliverableId}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  createQuestion: (projectId: string, body: Record<string, unknown>) =>
    request<{ question: ClientQuestionRecord }>(`/api/projects/${projectId}/questions`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  updateQuestion: (questionId: string, body: Record<string, unknown>) =>
    request<{ question: ClientQuestionRecord }>(`/api/questions/${questionId}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  deleteQuestion: (questionId: string) =>
    request<void>(`/api/questions/${questionId}`, { method: "DELETE" }),

  createClarificationShareLink: (projectId: string, expiresInDays = 30) =>
    request<{ id: string; share_token: string; share_path: string; expires_at: string }>(
      `/api/projects/${projectId}/questions/share-link`, {
        method: "POST",
        body: JSON.stringify({ expires_in_days: expiresInDays }),
      }
    ),

  getPublicClarification: (token: string) =>
    request<{
      project_id: string;
      project_name: string;
      category: string;
      questions: ClientQuestionRecord[];
      requirements_for_approval?: PublicRequirementReviewItem[];
      approved_requirement_codes?: string[];
      approved_by_client_at?: string | null;
    }>(`/api/public/clarify/${token}`),

  submitPublicClarification: (
    token: string,
    answers: Array<{ question_id: string; client_answer: string }>,
    client?: { client_name?: string; client_email?: string }
  ) =>
    request<{
      updated_count: number;
      updated_requirements_count?: number;
      brief_regenerated?: boolean;
      completeness_score?: number | null;
      scope_change_alerts?: ScopeChangeAlert[];
      project_id: string;
      project_name: string;
      category: string;
      questions: ClientQuestionRecord[];
      requirements_for_approval?: PublicRequirementReviewItem[];
      approved_requirement_codes?: string[];
      approved_by_client_at?: string | null;
    }>(`/api/public/clarify/${token}/submit`, {
      method: "POST",
      body: JSON.stringify({ answers, ...client }),
    }),

  approvePublicRequirements: (
    token: string,
    body: {
      client_name?: string;
      client_email?: string;
      approved_codes: string[];
      approval_note?: string;
    }
  ) =>
    request<{
      approved_count: number;
      approved_requirement_codes: string[];
      approved_by_client_at?: string | null;
      completeness_score?: number | null;
      questions: ClientQuestionRecord[];
      requirements_for_approval?: PublicRequirementReviewItem[];
    }>(`/api/public/clarify/${token}/approve`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  getCollaboration: (projectId: string) =>
    request<{
      collaboration: CollaborationState;
      activity: NotificationRecord[];
      smtp_status: {
        configured: boolean;
        host: string;
        port: number;
        from_addr: string;
        user_masked: string;
      };
    }>(`/api/projects/${projectId}/collaboration`),

  updateCollaboration: (
    projectId: string,
    body: Partial<{
      client_email: string;
      client_name: string;
      reminder_hours: number;
      auto_followup_enabled: boolean;
    }>
  ) =>
    request<{ collaboration: CollaborationState }>(`/api/projects/${projectId}/collaboration`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  composeClarificationEmail: (
    projectId: string,
    body: {
      idempotency_key?: string;
      client_email: string;
      client_name?: string;
      mode?: "initial" | "followup";
      portal_base_url?: string;
      custom_note?: string;
    }
  ) =>
    request<{
      subject: string;
      body_text: string;
      body_html: string;
      share_url: string;
      mailto_url: string;
      smtp_configured: boolean;
      unanswered_count: number;
      missing_count: number;
      contradictions_count: number;
      answered_count: number;
    }>(`/api/projects/${projectId}/collaboration/compose-email`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  sendClarificationEmail: (
    projectId: string,
    body: {
      idempotency_key?: string;
      client_email: string;
      client_name?: string;
      subject?: string;
      body_text?: string;
      body_html?: string;
      share_url?: string;
      mode?: "initial" | "followup";
      reminder_hours?: number;
      auto_followup_enabled?: boolean;
      portal_base_url?: string;
      custom_note?: string;
      smtp_override?: {
        smtp_host?: string;
        smtp_port?: number;
        smtp_user?: string;
        smtp_pass?: string;
        smtp_from?: string;
      };
    }
  ) =>
    request<{
      sent: boolean;
      delivery_status: string;
      provider: string;
      mailto_url: string;
      message: string;
      share_url: string;
      subject: string;
      body_text?: string;
      collaboration: CollaborationState;
      duplicate_prevented?: boolean;
    }>(`/api/projects/${projectId}/collaboration/send-email`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  generateFollowupQuestions: (projectId: string, focusNote?: string) =>
    request<{ added_count: number; questions: ClientQuestionRecord[] }>(
      `/api/projects/${projectId}/collaboration/followup-questions`,
      {
        method: "POST",
        body: JSON.stringify({ focus_note: focusNote || "" }),
      }
    ),

  regenerateBrief: (projectId: string) =>
    request<{ project: ProjectSummary }>(`/api/projects/${projectId}/brief/regenerate`, {
      method: "POST",
    }),

  updateRisk: (riskId: string, body: Record<string, unknown>) =>
    request<{ risk: RiskRecord }>(`/api/risks/${riskId}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  saveBrief: (
    projectId: string,
    sections: BriefSection[],
    options?: { summary?: string; createVersion?: boolean; changeSummary?: string }
  ) =>
    request<{ project: ProjectSummary }>(`/api/projects/${projectId}/brief`, {
      method: "PATCH",
      body: JSON.stringify({
        sections,
        summary: options?.summary,
        create_version: options?.createVersion ?? false,
        change_summary: options?.changeSummary || "Saved brief update",
      }),
    }),

  listVersions: (projectId: string) =>
    request<{ versions: BriefVersionRecord[] }>(`/api/projects/${projectId}/versions`),

  createVersion: (projectId: string, changeSummary: string) =>
    request<{ version: BriefVersionRecord }>(`/api/projects/${projectId}/versions`, {
      method: "POST",
      body: JSON.stringify({ change_summary: changeSummary }),
    }),

  restoreVersion: (projectId: string, versionId: string) =>
    request<{ project: ProjectSummary }>(`/api/projects/${projectId}/versions/${versionId}/restore`, {
      method: "POST",
    }),

  getChatHistory: (projectId: string, conversationId?: string) =>
    request<{ conversation: { id: string }; messages: ChatMessageRecord[] }>(
      `/api/projects/${projectId}/chat${conversationId ? `?conversation_id=${conversationId}` : ""}`
    ),

  startNewChat: (projectId: string) =>
    request<{ conversation: { id: string }; messages: ChatMessageRecord[] }>(
      `/api/projects/${projectId}/chat/new`,
      { method: "POST" }
    ),

  sendChatMessage: (
    projectId: string,
    body: { message: string; conversation_id?: string; active_section?: string }
  ) =>
    request<{ conversation: { id: string }; user_message?: ChatMessageRecord; message: ChatMessageRecord }>(
      `/api/projects/${projectId}/chat`,
      {
        method: "POST",
        body: JSON.stringify(body),
      }
    ),

  sendChatWithAttachment: (
    projectId: string,
    payload: {
      file: File;
      message?: string;
      conversation_id?: string;
      active_section?: string;
      run_full_analysis?: boolean;
    }
  ) => {
    const form = new FormData();
    form.append("file", payload.file);
    form.append("message", payload.message || "");
    if (payload.conversation_id) form.append("conversation_id", payload.conversation_id);
    if (payload.active_section) form.append("active_section", payload.active_section);
    form.append("run_full_analysis", String(Boolean(payload.run_full_analysis)));
    return request<{
      conversation: { id: string };
      user_message?: ChatMessageRecord;
      message: ChatMessageRecord;
      analyzed_project?: ProjectSummary;
      extracted_text?: string;
      filename?: string;
      source_type?: string;
    }>(`/api/projects/${projectId}/chat/upload`, { method: "POST", body: form }, true);
  },

  applyChatAction: (projectId: string, messageId: string, action: ProposedAction) =>
    request<{ status: string; action_type: string; result: unknown }>(
      `/api/projects/${projectId}/chat/apply`,
      {
        method: "POST",
        body: JSON.stringify({ message_id: messageId, action }),
      }
    ),

  previewImpact: (projectId: string, proposedChange: string, targetRequirementCode?: string) =>
    request<Record<string, unknown>>(`/api/projects/${projectId}/impact-preview`, {
      method: "POST",
      body: JSON.stringify({
        proposed_change: proposedChange,
        ...(targetRequirementCode ? { target_requirement_code: targetRequirementCode } : {}),
      }),
    }),

  signup: (body: { full_name: string; email: string; password: string }) =>
    request<{
      user: AuthUser;
      access_token?: string;
      requires_verification?: boolean;
      expires_in_minutes: number;
      delivery_mode: "email" | "in_app";
      message: string;
      verification_code?: string;
    }>("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  verifyEmail: (body: { email: string; code: string }) =>
    request<{
      verified: boolean;
      user: AuthUser;
      access_token: string;
      message: string;
    }>("/api/auth/verify-email", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  resendVerificationCode: (email: string) =>
    request<{
      user: AuthUser;
      expires_in_minutes: number;
      delivery_mode: "email" | "in_app";
      message: string;
      verification_code?: string;
    }>("/api/auth/resend-code", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),

  login: (body: { email: string; password: string }) =>
    request<{
      user: AuthUser;
      access_token: string;
      message: string;
    }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  forgotPassword: (email: string) =>
    request<{
      email: string;
      expires_in_minutes: number;
      delivery_mode: "email" | "in_app";
      message: string;
      reset_code?: string;
    }>("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),

  resetPassword: (body: { email: string; code: string; new_password: string }) =>
    request<{
      reset: boolean;
      user: AuthUser;
      message: string;
    }>("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  getCurrentUser: () => request<{ user: AuthUser }>("/api/auth/me"),

  updateAccountProfile: (body: { full_name: string; username: string; current_password: string }) =>
    request<{ user: AuthUser; access_token: string; message: string }>("/api/auth/profile", {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  startAccountEmailChange: (body: { new_email: string; current_password: string }) =>
    request<{
      user: AuthUser;
      delivery_mode: "email" | "in_app";
      expires_in_minutes: number;
      verification_code?: string | null;
      message: string;
    }>("/api/auth/change-email", { method: "POST", body: JSON.stringify(body) }),

  confirmAccountEmailChange: (code: string) =>
    request<{ user: AuthUser; access_token: string; message: string }>("/api/auth/confirm-email-change", {
      method: "POST",
      body: JSON.stringify({ code }),
    }),

  changeAccountPassword: (body: { current_password: string; new_password: string }) =>
    request<{ changed: boolean; message: string }>("/api/auth/change-password", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  listNotifications: () => request<{ notifications: NotificationRecord[] }>("/api/notifications"),

  exportBrief: async (
    projectId: string,
    format: "pdf" | "docx" | "json" | "markdown" | "txt",
    includeOriginalRequest = true,
    reportType: "brief" | "clarification" | "checklist" | "risk" = "brief"
  ): Promise<{ blob: Blob; filename: string; textPreview?: string }> => {
    const res = await fetchWithAuthRecovery(`/api/projects/${projectId}/export`, {
      method: "POST",
      body: JSON.stringify({
        format,
        include_original_request: includeOriginalRequest,
        report_type: reportType,
      }),
    });
    if (!res.ok) {
      throw new ApiError(`Export failed (${res.status})`, res.status);
    }
    const cd = res.headers.get("Content-Disposition") || "";
    const match = /filename="?([^"]+)"?/i.exec(cd);
    const ext = format === "markdown" ? "md" : format;
    const filename = match ? match[1] : `briefready-export.${ext}`;
    const blob = await res.blob();
    let textPreview: string | undefined;
    if (format === "markdown" || format === "txt" || format === "json") {
      textPreview = await blob.text();
    }
    return { blob, filename, textPreview };
  },

  exportIssues: async (
    projectId: string,
    provider: "jira" | "linear" | "github"
  ): Promise<{ blob: Blob; filename: string }> => {
    const res = await fetchWithAuthRecovery(`/api/projects/${projectId}/issue-export/${provider}`);
    if (!res.ok) {
      let message = `Issue export failed (${res.status})`;
      try { message = (await res.json()).detail || message; } catch { /* keep fallback */ }
      throw new ApiError(message, res.status);
    }
    const match = /filename="?([^";]+)"?/i.exec(res.headers.get("Content-Disposition") || "");
    return { blob: await res.blob(), filename: match?.[1] || `briefready-${provider}-issues` };
  },

  getProjectBlueprint: (projectId: string) =>
    request<{
      project_id: string;
      blueprint: ProjectBlueprint | null;
      needs_generation: boolean;
    }>(`/api/projects/${projectId}/blueprint`),

  freezeProjectScope: (projectId: string) =>
    request<{ project_id: string; baseline: ScopeBaseline }>(
      `/api/projects/${projectId}/scope-baselines`,
      { method: "POST", body: JSON.stringify({}) }
    ),

  generateProjectBlueprint: (
    projectId: string,
    body?: { preferred_stack?: string; team_size?: number; focus_notes?: string }
  ) =>
    request<{ project_id: string; blueprint: ProjectBlueprint }>(
      `/api/projects/${projectId}/blueprint/generate`,
      {
        method: "POST",
        body: JSON.stringify(body || {}),
      }
    ),

  updateProjectBlueprint: (projectId: string, blueprint: ProjectBlueprint) =>
    request<{ project_id: string; blueprint: ProjectBlueprint }>(
      `/api/projects/${projectId}/blueprint`,
      { method: "PUT", body: JSON.stringify({ blueprint }) }
    ),

  exportBlueprintReport: async (
    projectId: string,
    format: "pdf" | "markdown" | "json"
  ): Promise<{ blob: Blob; filename: string }> => {
    const res = await fetchWithAuthRecovery(`/api/projects/${projectId}/blueprint/export`, {
      method: "POST",
      body: JSON.stringify({ format }),
    });
    if (!res.ok) {
      throw new ApiError(`Blueprint export failed (${res.status})`, res.status);
    }
    const cd = res.headers.get("Content-Disposition") || "";
    const match = /filename="?([^"]+)"?/i.exec(cd);
    const ext = format === "markdown" ? "md" : format;
    const filename = match ? match[1] : `blueprint-readiness-report.${ext}`;
    return { blob: await res.blob(), filename };
  },
};
