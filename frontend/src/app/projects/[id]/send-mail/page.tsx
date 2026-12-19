"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  HelpCircle,
  Mail,
  Send,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { useBriefStore } from "@/store/useBriefStore";

export default function ProjectSendMailPage({ params }: { params: { id: string } }) {
  const queryClient = useQueryClient();
  const { setActiveProjectId, pushToast } = useBriefStore();

  const [clientEmail, setClientEmail] = useState("");
  const [customSubject, setCustomSubject] = useState("");
  const [customBodyText, setCustomBodyText] = useState("");
  const [shareUrlDraft, setShareUrlDraft] = useState("");
  const [showCustomMail, setShowCustomMail] = useState(false);
  const [isComposing, setIsComposing] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [deliveryResult, setDeliveryResult] = useState<{
    sent: boolean;
    recipient: string;
    shareUrl: string;
    subject: string;
    message: string;
  } | null>(null);
  const sendRequestKey = useRef<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["project", params.id],
    queryFn: async () => {
      setActiveProjectId(params.id);
      return api.getProject(params.id);
    },
  });

  if (isLoading || !data) {
    return (
      <AppShell projectId={params.id} title="Send Client Mail">
        <Card className="p-8 text-sm text-ink-secondary">
          Loading analyzed missing details...
        </Card>
      </AppShell>
    );
  }

  const { project, requirements, client_questions } = data;
  const missingOrUnclear = requirements.filter(
    (r) =>
      (r.classification === "missing" ||
        r.classification === "unclear" ||
        r.classification === "assumption" ||
        r.classification === "contradictory") &&
      r.status !== "resolved"
  );
  const unansweredQuestions = client_questions.filter(
    (q) => q.status !== "answered" && q.status !== "dismissed"
  );

  const portalBase =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";

  const handleComposePreview = async () => {
    setErrorBanner(null);
    const trimmed = clientEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setErrorBanner("Enter valid details — please enter a valid Client Mail ID first.");
      return;
    }
    setIsComposing(true);
    try {
      const draft = await api.composeClarificationEmail(project.id, {
        client_email: trimmed,
        mode: "initial",
        portal_base_url: portalBase,
      });
      setCustomSubject(draft.subject);
      setCustomBodyText(draft.body_text);
      setShareUrlDraft(draft.share_url);
      setShowCustomMail(true);
      pushToast({
        title: "Email draft ready",
        description: "Review or customize the message and form link before sending.",
        variant: "default",
      });
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Unable to compose email draft.");
    } finally {
      setIsComposing(false);
    }
  };

  const handleSendMail = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);
    const trimmed = clientEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setErrorBanner("Enter valid details — please enter a valid Client Mail ID.");
      return;
    }

    setIsSending(true);
    try {
      const requestKey = sendRequestKey.current || (
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `email-${Date.now()}-${Math.random().toString(36).slice(2)}`
      );
      sendRequestKey.current = requestKey;
      const res = await api.sendClarificationEmail(project.id, {
        idempotency_key: requestKey,
        client_email: trimmed,
        mode: "initial",
        portal_base_url: portalBase,
        subject: customSubject.trim() || undefined,
        body_text: customBodyText.trim() || undefined,
        share_url: shareUrlDraft || undefined,
      });
      setDeliveryResult({
        sent: res.sent,
        recipient: trimmed,
        shareUrl: res.share_url,
        subject: res.subject,
        message: res.message,
      });
      sendRequestKey.current = null;
      await queryClient.invalidateQueries({ queryKey: ["project", params.id] });
      pushToast({
        title: res.sent ? "Email Accepted by SMTP" : "Email Not Sent",
        description: res.sent
          ? `SMTP accepted the message for ${trimmed}. Inbox delivery is not confirmed.`
          : res.message,
        variant: res.sent ? "success" : "warning",
      });
    } catch (err) {
      if ((err as { status?: number })?.status === 502) sendRequestKey.current = null;
      const msg = err instanceof Error ? err.message : "Failed to send clarification mail.";
      setErrorBanner(msg);
      pushToast({ title: "Send Failed", description: msg, variant: "error" });
    } finally {
      setIsSending(false);
    }
  };

  const handleCopyShareUrl = async () => {
    if (!deliveryResult?.shareUrl) return;
    await navigator.clipboard.writeText(deliveryResult.shareUrl);
    pushToast({ title: "Client form link copied", variant: "success" });
  };

  return (
    <AppShell
      projectId={project.id}
      projectName={project.name}
      title="Send Mail to Client"
      subtitle={`${project.name} — Share detected missing requirements & clarification form link`}
      actions={
        <Link href={`/projects/${project.id}`}>
          <Button size="sm" variant="outline">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Analysis
          </Button>
        </Link>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Enter Client Mail ID + Custom Mail + Send Directly */}
        <Card className="lg:col-span-7 p-6 space-y-5">
          <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
            <div>
              <h2 className="font-headline font-bold text-lg text-[#172443] dark:text-white">
                Send Clarification Link &amp; Missing Details
              </h2>
              <p className="text-xs text-[#555F72] dark:text-[#A1ABC2] mt-0.5">
                BriefReady X includes the missing decisions, client questions, and direct response form link automatically.
              </p>
            </div>
            <Badge variant="blue">{unansweredQuestions.length} Open Questions</Badge>
          </div>

          {errorBanner && (
            <div
              role="alert"
              className="rounded-lg border border-[#E45D68] bg-[#FFEDEC] px-3.5 py-2.5 text-xs font-medium text-[#AA3240]"
            >
              {errorBanner}
            </div>
          )}

          {deliveryResult && (
            <div className="rounded-xl border border-[#20A779]/40 bg-[#E6F7F1] dark:bg-[#0F2E22] p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#006C4C] dark:text-[#6EE7B7]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{deliveryResult.message}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/90 dark:bg-[#172443] border border-[#20A779]/30 px-3 py-2">
                <span className="font-mono text-[11px] text-[#172443] dark:text-white truncate max-w-full">
                  {deliveryResult.shareUrl}
                </span>
                <Button size="sm" variant="outline" onClick={handleCopyShareUrl}>
                  <Copy className="w-3.5 h-3.5" /> Copy Form Link
                </Button>
              </div>
            </div>
          )}

          <form onSubmit={handleSendMail} className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#172443] dark:text-[#E2E8F0] inline-flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#315EF5]" />
                Enter Client Mail ID
              </span>
              <input
                id="send-mail-client-email"
                type="email"
                required
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="client@company.com"
                className="w-full rounded-lg border border-[#C4C5D8] dark:border-[#3A4667] bg-[#F7F8FA] dark:bg-[#1D2A4A] px-3.5 py-2.5 text-sm text-[#20283A] dark:text-white focus:border-[#315EF5] focus:outline-none"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                id="toggle-custom-mail-btn"
                type="button"
                onClick={() => setShowCustomMail((v) => !v)}
                className="text-xs font-semibold text-[#315EF5] hover:underline"
              >
                {showCustomMail ? "Hide Custom Mail Options" : "+ Customize Mail Subject & Message"}
              </button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleComposePreview}
                disabled={isComposing}
              >
                <Sparkles className="w-3.5 h-3.5 text-[#315EF5]" />
                {isComposing ? "Generating Draft..." : "Preview / Edit Auto-Draft"}
              </Button>
            </div>

            {showCustomMail && (
              <div className="space-y-3 rounded-xl border border-[#E2E6F0] dark:border-[#3A4667] bg-[#F7F8FA] dark:bg-[#1D2A4A]/50 p-4">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-[#555F72] dark:text-[#A1ABC2]">
                    Custom Subject (optional)
                  </span>
                  <input
                    id="send-mail-subject"
                    type="text"
                    value={customSubject}
                    onChange={(e) => setCustomSubject(e.target.value)}
                    placeholder={`${project.name} — Clarification Questions & Form Link`}
                    className="w-full rounded-lg border border-[#E2E6F0] dark:border-[#3A4667] bg-white dark:bg-[#172443] px-3 py-2 text-xs text-[#20283A] dark:text-white focus:border-[#315EF5] focus:outline-none"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-[#555F72] dark:text-[#A1ABC2]">
                    Custom Mail Content (leave blank to auto-send missing details + form link)
                  </span>
                  <textarea
                    id="send-mail-body"
                    rows={7}
                    value={customBodyText}
                    onChange={(e) => setCustomBodyText(e.target.value)}
                    placeholder="Write custom mail text here, or click 'Preview / Edit Auto-Draft' above to customize the generated email..."
                    className="w-full rounded-lg border border-[#E2E6F0] dark:border-[#3A4667] bg-white dark:bg-[#172443] px-3 py-2 text-xs text-[#20283A] dark:text-white focus:border-[#315EF5] focus:outline-none font-mono"
                  />
                </label>
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-border">
              <span className="text-xs text-ink-secondary">
                Includes live form link so client can reply without signing up.
              </span>
              <button
                id="send-mail-submit-btn"
                type="submit"
                disabled={isSending}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#20A779] text-white text-sm font-semibold hover:bg-[#17855f] disabled:opacity-60 transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>{isSending ? "Sending Mail..." : "Send Mail Directly"}</span>
              </button>
            </div>
          </form>
        </Card>

        {/* Right: Summary of What Is Missing Being Sent */}
        <Card className="lg:col-span-5 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h3 className="font-headline font-bold text-sm text-[#172443] dark:text-white inline-flex items-center gap-1.5">
              <HelpCircle className="w-4 h-4 text-[#315EF5]" />
              What Will Be Included
            </h3>
            <span className="font-mono text-xs text-ink-secondary">
              Score: {project.completeness_score}/100
            </span>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#555F72] dark:text-[#A1ABC2] uppercase tracking-wider">
              Missing &amp; Unclear Requirements ({missingOrUnclear.length})
            </p>
            {missingOrUnclear.length === 0 ? (
              <p className="text-xs text-ink-secondary">
                No open missing or unclear requirements remaining.
              </p>
            ) : (
              <ul className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {missingOrUnclear.slice(0, 8).map((r) => (
                  <li
                    key={r.id}
                    className="rounded-lg border border-border bg-surface-subtle/50 px-3 py-2 text-xs"
                  >
                    <span className="font-mono font-semibold text-[#315EF5] mr-1.5">
                      {r.code}
                    </span>
                    <span className="font-semibold text-ink">{r.title}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-2 pt-2 border-t border-border">
            <p className="text-xs font-semibold text-[#555F72] dark:text-[#A1ABC2] uppercase tracking-wider">
              Client Clarification Questions ({unansweredQuestions.length})
            </p>
            {unansweredQuestions.length === 0 ? (
              <p className="text-xs text-ink-secondary">
                All clarification questions have been answered.
              </p>
            ) : (
              <ul className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {unansweredQuestions.slice(0, 6).map((q, idx) => (
                  <li
                    key={q.id}
                    className="rounded-lg border border-border px-3 py-2 text-xs text-ink"
                  >
                    <span className="font-semibold mr-1.5">{idx + 1}.</span>
                    {q.question_text}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
