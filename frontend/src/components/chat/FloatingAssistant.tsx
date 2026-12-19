"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Bot,
  Check,
  Copy,
  FileText,
  ImagePlus,
  Loader2,
  MessageSquarePlus,
  Paperclip,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Button, cn } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { hasAuthenticatedSession } from "@/lib/session";
import { useBriefStore } from "@/store/useBriefStore";
import type { ChatMessageRecord, ProposedAction } from "@/types/brief";

const SUGGESTED_PROMPTS = [
  "Which requirements are unclear or missing?",
  "Are there any contradictions in this request?",
  "Generate prioritized questions for the client.",
  "What deliverables are needed for v1?",
  "Summarize the main risks and scope boundaries.",
  "Improve the project overview and objectives.",
];

const ACCEPTED_CHAT_FILES = ".png,.jpg,.jpeg,.webp,.pdf,.docx,.txt,.md";

function isImageFilename(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower.endsWith(".png") ||
    lower.endsWith(".jpg") ||
    lower.endsWith(".jpeg") ||
    lower.endsWith(".webp")
  );
}

function renderInlineFormatted(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#172443] dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <span
          key={idx}
          className="font-mono text-xs px-1.5 py-0.5 rounded bg-[#EAF0FF] text-[#172443] dark:bg-[#23335A] dark:text-[#58C8E8]"
        >
          {part.slice(1, -1)}
        </span>
      );
    }
    // Strip any stray lone asterisks left by malformed markdown
    return part.replace(/\*/g, "");
  });
}

function FormattedAssistantText({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  return (
    <div className="space-y-1.5 text-sm leading-relaxed">
      {lines.map((rawLine, idx) => {
        const trimmed = rawLine.trim();
        if (!trimmed) {
          return <div key={idx} className="h-1" />;
        }

        // Heading lines (#, ##, ###)
        const headingMatch = /^#{1,6}\s+(.*)$/.exec(trimmed);
        if (headingMatch) {
          return (
            <p key={idx} className="font-semibold text-[#172443] dark:text-white pt-1">
              {renderInlineFormatted(headingMatch[1])}
            </p>
          );
        }

        // Bullet lines (*, -, •)
        const bulletMatch = /^(?:[-*•])\s+(.*)$/.exec(trimmed);
        if (bulletMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="text-[#315EF5] dark:text-[#58C8E8] font-bold leading-5 select-none">
                &bull;
              </span>
              <span className="flex-1">{renderInlineFormatted(bulletMatch[1])}</span>
            </div>
          );
        }

        // Numbered list lines (1. ...)
        const numMatch = /^(\d+[.)])\s+(.*)$/.exec(trimmed);
        if (numMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="font-mono text-xs font-semibold text-[#315EF5] dark:text-[#58C8E8] pt-0.5 shrink-0">
                {numMatch[1]}
              </span>
              <span className="flex-1">{renderInlineFormatted(numMatch[2])}</span>
            </div>
          );
        }

        return <p key={idx}>{renderInlineFormatted(trimmed)}</p>;
      })}
    </div>
  );
}

export function FloatingAssistant({ embedded = false }: { embedded?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { activeProjectId, setActiveProjectId, chatOpen, setChatOpen, pushToast } = useBriefStore();

  const [projectId, setProjectId] = useState<string | null>(activeProjectId);
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [input, setInput] = useState("");
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [attachedPreviewUrl, setAttachedPreviewUrl] = useState<string | null>(null);
  const [runFullAnalysis, setRunFullAnalysis] = useState(false);
  const [latestAnalyzedId, setLatestAnalyzedId] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Detect project ID from URL /projects/[id] or store
  useEffect(() => {
    const match = /\/projects\/([a-zA-Z0-9-]+)/.exec(pathname || "");
    if (match && match[1]) {
      setProjectId(match[1]);
      setActiveProjectId(match[1]);
    } else if (activeProjectId) {
      setProjectId(activeProjectId);
    }
  }, [pathname, activeProjectId, setActiveProjectId]);

  useEffect(() => {
    if (!attachedFile || !isImageFilename(attachedFile.name)) {
      setAttachedPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(attachedFile);
    setAttachedPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [attachedFile]);

  const ensureProjectAndLoad = async (isCancelled?: () => boolean) => {
    let targetId = projectId;
    if (!targetId) {
      const list =
        typeof api?.listProjects === "function"
          ? await api.listProjects()
          : { projects: [], session_id: "" };
      if (isCancelled?.()) return;
      if (list.projects.length > 0) {
        targetId = list.projects[0].id;
        setProjectId(targetId);
        setActiveProjectId(targetId);
      } else {
        setConversationId(undefined);
        setMessages([]);
        const healthRes =
          typeof api.health === "function" ? await api.health().catch(() => null) : null;
        if (!isCancelled?.() && healthRes) {
          setGeminiConfigured(healthRes.ai_configured ?? healthRes.gemini_configured);
        }
        return;
      }
    }
    setConversationId(undefined);
    setMessages([]);
    setLoading(true);
    setErrorMsg(null);
    try {
      const [res, healthRes] = await Promise.all([
        api.getChatHistory(targetId),
        typeof api.health === "function" ? api.health().catch(() => null) : Promise.resolve(null),
      ]);
      if (isCancelled?.()) return;
      setConversationId(res.conversation.id);
      setMessages(res.messages);
      if (healthRes) {
        setGeminiConfigured(healthRes.ai_configured ?? healthRes.gemini_configured);
      }
    } catch (err) {
      if (isCancelled?.()) return;
      setErrorMsg(err instanceof Error ? err.message : "Failed to load conversation.");
    } finally {
      if (!isCancelled?.()) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    let cancelled = false;
    if (chatOpen || embedded) {
      ensureProjectAndLoad(() => cancelled);
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatOpen, embedded, projectId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const handleFileChange = (picked: File | null) => {
    if (!picked) return;
    const lower = picked.name.toLowerCase();
    const ok =
      lower.endsWith(".png") ||
      lower.endsWith(".jpg") ||
      lower.endsWith(".jpeg") ||
      lower.endsWith(".webp") ||
      lower.endsWith(".pdf") ||
      lower.endsWith(".docx") ||
      lower.endsWith(".txt") ||
      lower.endsWith(".md");
    if (!ok) {
      pushToast({
        title: "Unsupported file",
        description: "Upload PNG, JPG, WEBP, PDF, DOCX, TXT, or MD.",
        variant: "error",
      });
      return;
    }
    if (picked.size > 10 * 1024 * 1024) {
      pushToast({
        title: "File exceeds 10 MB",
        description: "Please upload a smaller photo or document.",
        variant: "error",
      });
      return;
    }
    setAttachedFile(picked);
  };

  const handleSend = async (customText?: string) => {
    const text = (customText ?? input).trim();
    const fileToSend = customText ? null : attachedFile;
    if ((!text && !fileToSend) || sending) return;

    let activePid = projectId;
    if (!activePid) {
      try {
        const list =
          typeof api?.listProjects === "function" ? await api.listProjects() : { projects: [] };
        if (list.projects.length > 0) {
          activePid = list.projects[0].id;
        } else {
          const derivedName = fileToSend
            ? fileToSend.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 80) ||
              "Scanned Requirement Project"
            : "Requirement Assistant Chat";
          const created = await api.createProject({
            name: derivedName,
            category: "Web Application",
            summary: text ? text.slice(0, 300) : "Created from BriefReady Assistant session.",
          });
          activePid = created.project.id;
          await queryClient.invalidateQueries({ queryKey: ["projects"] });
        }
        setProjectId(activePid);
        setActiveProjectId(activePid);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Could not initialize workspace project.");
        return;
      }
    }

    if (!customText) setInput("");
    if (fileToSend) setAttachedFile(null);
    setErrorMsg(null);

    const displayUserText = fileToSend
      ? `[Attached ${fileToSend.name}]${text ? `\n${text}` : "\nScan & analyze this upload."}`
      : text;

    const optimistic: ChatMessageRecord = {
      id: `temp-${Date.now()}`,
      conversation_id: conversationId || "",
      project_id: activePid,
      role: "user",
      content: displayUserText,
      action_applied: false,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);
    setSending(true);

    try {
      if (fileToSend) {
        const res = await api.sendChatWithAttachment(activePid, {
          file: fileToSend,
          message: text,
          conversation_id: conversationId,
          active_section: pathname || undefined,
          run_full_analysis: runFullAnalysis,
        });
        setConversationId(res.conversation.id);
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== optimistic.id),
          res.user_message ?? { ...optimistic, id: `user-${Date.now()}` },
          res.message,
        ]);
        if (res.analyzed_project) {
          setLatestAnalyzedId(res.analyzed_project.id);
          await queryClient.invalidateQueries({ queryKey: ["projects"] });
          pushToast({
            title: "Scanned & analyzed into new project",
            description: res.analyzed_project.name,
            variant: "success",
          });
        } else {
          pushToast({
            title: `Scanned ${res.filename || fileToSend.name}`,
            description: "Extracted requirements & reviewed with AI assistant.",
            variant: "success",
          });
        }
        setRunFullAnalysis(false);
      } else {
        const res = await api.sendChatMessage(activePid, {
          message: text,
          conversation_id: conversationId,
          active_section: pathname || undefined,
        });
        setConversationId(res.conversation.id);
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== optimistic.id),
          res.user_message ?? { ...optimistic, id: `user-${Date.now()}` },
          res.message,
        ]);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Assistant request failed.";
      setErrorMsg(msg);
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
    } finally {
      setSending(false);
    }
  };

  const handleNewConversation = async () => {
    if (!projectId) return;
    setLoading(true);
    setErrorMsg(null);
    setLatestAnalyzedId(null);
    try {
      const res = await api.startNewChat(projectId);
      setConversationId(res.conversation.id);
      setMessages([]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to start new conversation.");
    } finally {
      setLoading(false);
    }
  };

  const handleApplyAction = async (messageId: string, action: ProposedAction) => {
    if (!projectId) return;
    setApplyingId(messageId);
    try {
      await api.applyChatAction(projectId, messageId, action);
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, action_applied: true } : m))
      );
      await queryClient.invalidateQueries({ queryKey: ["project", projectId] });
      pushToast({
        title: "Assistant change applied",
        description: action.summary,
        variant: "success",
      });
    } catch (err) {
      pushToast({
        title: "Failed to apply action",
        description: err instanceof Error ? err.message : "Validation error",
        variant: "error",
      });
    } finally {
      setApplyingId(null);
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const panelContent = (
    <div
      className={cn(
        "flex flex-col bg-white dark:bg-[#172443] border border-[#E2E6F0] dark:border-[#232F4F] overflow-hidden",
        embedded
          ? "h-[calc(100vh-11rem)] rounded-2xl shadow-card"
          : "w-[390px] sm:w-[440px] max-w-[calc(100vw-1.5rem)] h-[600px] max-h-[calc(100vh-4.5rem)] rounded-2xl shadow-2xl"
      )}
    >
      {/* Header */}
      <div className="px-4 py-3 bg-[#172443] text-white flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#315EF5] flex items-center justify-center">
            <Bot className="w-4 h-4 text-white" />
          </div>
          <div>
            <p className="text-sm font-headline font-semibold leading-tight">BriefReady Assistant</p>
            <p className="text-[11px] text-[#58C8E8] font-mono">
              Live AI Copilot &bull; Photo &amp; PDF Scanner
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleNewConversation}
            title="New conversation"
            className="p-1.5 rounded-lg hover:bg-white/10 text-white/80 hover:text-white"
          >
            <MessageSquarePlus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleNewConversation}
            title="Clear conversation"
            className="p-1.5 rounded-lg hover:bg-white/10 text-white/80 hover:text-white"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          {!embedded && (
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              title="Close assistant"
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/80 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F7F8FA] dark:bg-[#0F1629]">
        {loading ? (
          <div className="flex items-center justify-center h-full text-sm text-[#798398] gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#315EF5]" /> Loading project context...
          </div>
        ) : messages.length === 0 ? (
          <div className="space-y-3">
            <div className="rounded-xl bg-white dark:bg-[#172443] border border-[#E2E6F0] dark:border-[#232F4F] p-3.5 text-sm text-[#20283A] dark:text-white">
              <p className="font-semibold flex items-center gap-1.5 mb-1">
                <Sparkles className="w-4 h-4 text-[#315EF5]" /> Project-Aware Intelligence + Vision Scan
              </p>
              <p className="text-[#555F72] dark:text-[#A1ABC2] text-xs leading-relaxed">
                Ask about requirements, upload a <strong>photo (PNG/JPG)</strong> or{" "}
                <strong>PDF</strong> to scan &amp; extract requirements, or propose brief updates.
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EAF0FF] text-[#172443] text-xs font-semibold hover:bg-[#315EF5] hover:text-white transition"
                >
                  <ImagePlus className="w-3.5 h-3.5" /> Upload Photo or PDF to Scan
                </button>
              </div>
            </div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#798398]">
              Suggested Prompts
            </p>
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => handleSend(p)}
                  className="text-left text-xs px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#172443] border border-[#E2E6F0] dark:border-[#3A4667] hover:border-[#315EF5] hover:text-[#315EF5] transition"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={cn("flex flex-col gap-1.5", m.role === "user" ? "items-end" : "items-start")}
            >
              <div
                className={cn(
                  "max-w-[90%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
                  m.role === "user"
                    ? "bg-[#315EF5] text-white rounded-br-sm whitespace-pre-wrap"
                    : "bg-white dark:bg-[#172443] border border-[#E2E6F0] dark:border-[#232F4F] text-[#20283A] dark:text-white rounded-bl-sm shadow-sm"
                )}
              >
                {m.role === "assistant" ? (
                  <FormattedAssistantText content={m.content} />
                ) : (
                  m.content
                )}
              </div>

              {m.role === "assistant" && (
                <div className="flex items-center gap-3 px-1">
                  <button
                    type="button"
                    onClick={() => handleCopy(m.id, m.content)}
                    className="text-[11px] text-[#798398] hover:text-[#172443] dark:hover:text-white inline-flex items-center gap-1"
                  >
                    {copiedId === m.id ? (
                      <>
                        <Check className="w-3 h-3 text-[#20A779]" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" /> Copy
                      </>
                    )}
                  </button>
                  {latestAnalyzedId && m.content.includes(`/projects/${latestAnalyzedId}`) && (
                    <Link
                      href={`/projects/${latestAnalyzedId}`}
                      onClick={() => {
                        setActiveProjectId(latestAnalyzedId);
                        if (!embedded) setChatOpen(false);
                      }}
                      className="text-[11px] font-semibold text-[#315EF5] hover:underline inline-flex items-center gap-1"
                    >
                      Open Analyzed Project <ArrowRight className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              )}

              {m.proposed_action && (
                <div className="w-full max-w-[92%] rounded-xl border border-[#315EF5]/35 bg-[#EAF0FF]/60 dark:bg-[#23335A]/60 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-semibold uppercase text-[#315EF5] dark:text-[#58C8E8]">
                      Proposed Action: {m.proposed_action.action_type.replace(/_/g, " ")}
                    </span>
                  </div>
                  <p className="text-xs text-[#20283A] dark:text-white">{m.proposed_action.summary}</p>
                  {m.action_applied ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#006C4C] dark:text-[#58E0AF]">
                      <Check className="w-3.5 h-3.5" /> Confirmed &amp; Applied
                    </span>
                  ) : (
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={applyingId === m.id}
                      onClick={() => handleApplyAction(m.id, m.proposed_action!)}
                    >
                      {applyingId === m.id ? "Applying..." : "Confirm & Apply Change"}
                    </Button>
                  )}
                </div>
              )}
            </div>
          ))
        )}

        {sending && (
          <div className="flex items-center gap-2 text-xs text-[#555F72] dark:text-[#A1ABC2] bg-white dark:bg-[#172443] border border-[#E2E6F0] dark:border-[#232F4F] rounded-xl px-3 py-2 w-fit">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#315EF5]" />
            Scanning &amp; analyzing with AI...
          </div>
        )}

        {geminiConfigured === false && (
          <div className="rounded-xl border border-[#E9A23B]/50 bg-[#FFF5E5] p-3 text-xs text-[#462A00]">
            <span className="font-semibold">AI API key not configured:</span> Add{" "}
            <code className="font-mono">GROQ_API_KEY</code> or{" "}
            <code className="font-mono">GEMINI_API_KEY</code> in{" "}
            <code className="font-mono">backend/.env</code> to enable live replies.
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-[#E45D68]/50 bg-[#FFEDEC] p-3 text-xs text-[#AA3240]">
            {errorMsg}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Attachment preview strip */}
      {attachedFile && (
        <div className="px-3 py-2 border-t border-[#E2E6F0] dark:border-[#232F4F] bg-[#F1F4FA] dark:bg-[#1D2A4A] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {attachedPreviewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={attachedPreviewUrl}
                  alt={attachedFile.name}
                  className="w-9 h-9 rounded object-cover border border-[#C4C5D8] shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded bg-[#EAF0FF] text-[#315EF5] flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#172443] dark:text-white truncate">
                  {attachedFile.name}
                </p>
                <p className="text-[10px] font-mono text-[#555F72] dark:text-[#A1ABC2]">
                  {(attachedFile.size / 1024).toFixed(1)} KB &bull; Ready to scan
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAttachedFile(null)}
              aria-label="Remove attached file"
              className="p-1 rounded text-[#555F72] hover:text-[#AA3240]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <label className="flex items-center gap-2 text-[11px] font-medium text-[#172443] dark:text-[#EAF0FF] cursor-pointer">
            <input
              type="checkbox"
              checked={runFullAnalysis}
              onChange={(e) => setRunFullAnalysis(e.target.checked)}
              className="rounded accent-[#315EF5]"
            />
            <span>Run full 6-Agent X-Ray pipeline &amp; create a new project brief from this scan</span>
          </label>
        </div>
      )}

      {/* Input Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="p-3 border-t border-[#E2E6F0] dark:border-[#232F4F] bg-white dark:bg-[#172443] flex items-center gap-2"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED_CHAT_FILES}
          className="hidden"
          aria-label="Attach photo or PDF to scan"
          onChange={(e) => {
            handleFileChange(e.target.files?.[0] || null);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={sending}
          title="Upload Photo (PNG/JPG/WEBP) or PDF/DOCX/TXT to scan"
          aria-label="Upload Photo or PDF"
          className="h-9 w-9 rounded-lg border border-[#C4C5D8] dark:border-[#3A4667] bg-[#F7F8FA] dark:bg-[#1D2A4A] hover:bg-[#EAF0FF] text-[#172443] dark:text-white flex items-center justify-center shrink-0 transition"
        >
          <Paperclip className="w-4 h-4 text-[#315EF5]" />
        </button>

        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            attachedFile ? "Optional question about upload (or hit Send to scan)..." : "Ask about requirements, or upload Photo/PDF..."
          }
          aria-label="Ask BriefReady Assistant"
          className="flex-1 h-9 rounded-lg border border-[#C4C5D8] dark:border-[#3A4667] bg-[#F7F8FA] dark:bg-[#1D2A4A] px-3 text-sm text-[#20283A] dark:text-white placeholder:text-[#798398] focus:outline-none focus:ring-2 focus:ring-[#315EF5]/35"
        />
        <Button
          type="submit"
          size="sm"
          disabled={sending || (!input.trim() && !attachedFile)}
          aria-label="Send message"
        >
          <Send className="w-3.5 h-3.5" />
        </Button>
      </form>
    </div>
  );

  if (embedded) return panelContent;

  if (
    pathname?.startsWith("/login") ||
    pathname?.startsWith("/signup") ||
    pathname?.startsWith("/auth") ||
    pathname?.startsWith("/clarify")
  ) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-50">
      {chatOpen && hasAuthenticatedSession() ? (
        panelContent
      ) : (
        <button
          type="button"
          onClick={() => {
            if (!hasAuthenticatedSession()) {
              router.push("/login?next=/assistant");
              return;
            }
            setChatOpen(true);
          }}
          aria-label="Open BriefReady Assistant"
          className="group flex items-center gap-2.5 rounded-full bg-[#172443] hover:bg-[#315EF5] text-white p-2 sm:pl-4 sm:pr-5 sm:py-3 shadow-glow border border-white/15 transition-all hover:scale-[1.02]"
        >
          <span className="w-9 h-9 sm:w-7 sm:h-7 rounded-full bg-[#315EF5] flex items-center justify-center">
            <Bot className="w-4 h-4" />
          </span>
          <span className="hidden sm:inline text-sm font-semibold">BriefReady Assistant</span>
        </button>
      )}
    </div>
  );
}
