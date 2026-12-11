import { AuthUser, getAuthHeader, getOrCreateSessionId } from "./session";
import type {
  BriefSection,
  BriefVersionRecord,
  ChatMessageRecord,
  ClientQuestionRecord,
  DeliverableRecord,
  NotificationRecord,
  ProjectDetail,
  ProjectSummary,
  ProposedAction,
  RequirementRecord,
  RiskRecord,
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

async function request<T>(path: string, init: RequestInit = {}, isFormData = false): Promise<T> {
  const headers = await buildHeaders(isFormData);
  const res = await fetch(resolveApiUrl(path), {
    ...init,
    headers: {
      ...headers,
      ...(init.headers as Record<string, string> | undefined),
    },
  });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      msg = data.detail || data.message || msg;
    } catch {
      const txt = await res.text();
      if (txt) msg = txt;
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

  loadDemoProject: () => request<ProjectDetail>("/api/demo/load", { method: "POST" }),

  getProject: (projectId: string) => request<ProjectDetail>(`/api/projects/${projectId}`),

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
    file?: File | null;
  }): Promise<ProjectDetail> => {
    if (payload.file) {
      const form = new FormData();
      form.append("project_name", payload.projectName);
      form.append("project_category", payload.projectCategory);
      form.append("request_text", payload.requestText);
      form.append("additional_context", payload.additionalContext || "");
      form.append("analysis_depth", payload.analysisDepth || "standard");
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

  createClarificationShareLink: (projectId: string) =>
    request<{ share_token: string; share_path: string }>(`/api/projects/${projectId}/questions/share-link`, {
      method: "POST",
    }),

  getPublicClarification: (token: string) =>
    request<{
      project_id: string;
      project_name: string;
      category: string;
      questions: ClientQuestionRecord[];
    }>(`/api/public/clarify/${token}`),

  submitPublicClarification: (
    token: string,
    answers: Array<{ question_id: string; client_answer: string }>
  ) =>
    request<{
      updated_count: number;
      updated_requirements_count?: number;
      brief_regenerated?: boolean;
      completeness_score?: number | null;
      project_id: string;
      project_name: string;
      category: string;
      questions: ClientQuestionRecord[];
    }>(`/api/public/clarify/${token}/submit`, {
      method: "POST",
      body: JSON.stringify({ answers }),
    }),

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
      requires_verification: boolean;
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

  listNotifications: () => request<{ notifications: NotificationRecord[] }>("/api/notifications"),

  exportBrief: async (
    projectId: string,
    format: "pdf" | "docx" | "json" | "markdown" | "txt",
    includeOriginalRequest = true,
    reportType: "brief" | "clarification" | "checklist" | "risk" = "brief"
  ): Promise<{ blob: Blob; filename: string; textPreview?: string }> => {
    const headers = await buildHeaders(false);
    const res = await fetch(resolveApiUrl(`/api/projects/${projectId}/export`), {
      method: "POST",
      headers,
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
};
