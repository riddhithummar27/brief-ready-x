"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Download, Link2, Plus, RefreshCw, Trash2 } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Button, Card, Input, PriorityBadge, Textarea } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { useBriefStore } from "@/store/useBriefStore";
import type { PriorityLevel } from "@/types/brief";

export default function ClientQuestionsPage({ params }: { params: { id: string } }) {
  const queryClient = useQueryClient();
  const { pushToast } = useBriefStore();
  const [showAdd, setShowAdd] = useState(false);
  const [copied, setCopied] = useState(false);
  const [sharePath, setSharePath] = useState<string | null>(null);
  const [shareExpiresAt, setShareExpiresAt] = useState<string | null>(null);
  const [expiresInDays, setExpiresInDays] = useState(30);
  const [regenerating, setRegenerating] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [newQ, setNewQ] = useState({
    question_text: "",
    reason: "",
    priority: "high" as PriorityLevel,
  });

  const { data, isLoading } = useQuery({
    queryKey: ["project", params.id],
    queryFn: () => api.getProject(params.id),
  });
  const { data: shareLinksData } = useQuery({
    queryKey: ["client-share-links", params.id],
    queryFn: () => api.listClientShareLinks(params.id),
  });

  const questions = data?.client_questions || [];

  const handleSaveAnswer = async (qid: string, currentAnswer: string) => {
    const val = answers[qid] ?? currentAnswer;
    try {
      await api.updateQuestion(qid, { client_answer: val, status: val.trim() ? "answered" : "pending" });
      await queryClient.invalidateQueries({ queryKey: ["project", params.id] });
      pushToast({ title: "Client response recorded", variant: "success" });
    } catch (err) {
      pushToast({
        title: "Save failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    }
  };

  const handleDelete = async (qid: string) => {
    try {
      await api.deleteQuestion(qid);
      await queryClient.invalidateQueries({ queryKey: ["project", params.id] });
      pushToast({ title: "Question deleted", variant: "default" });
    } catch (err) {
      pushToast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createQuestion(params.id, newQ);
      await queryClient.invalidateQueries({ queryKey: ["project", params.id] });
      setNewQ({ question_text: "", reason: "", priority: "high" });
      setShowAdd(false);
      pushToast({ title: "Client question added", variant: "success" });
    } catch (err) {
      pushToast({
        title: "Could not add question",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    }
  };

  const handleShareLink = async () => {
    try {
      const res = await api.createClarificationShareLink(params.id, expiresInDays);
      setSharePath(res.share_path);
      setShareExpiresAt(res.expires_at);
      await queryClient.invalidateQueries({ queryKey: ["client-share-links", params.id] });
      const fullUrl = `${window.location.origin}${res.share_path}`;
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(fullUrl).catch(() => {});
      }
      pushToast({
        title: "Public Client Link Ready",
        description: "Copied shareable link (no sign-in required for client).",
        variant: "success",
      });
    } catch (err) {
      pushToast({
        title: "Failed to create share link",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    }
  };

  const handleRevokeLink = async (linkId: string) => {
    try {
      await api.revokeClientShareLink(params.id, linkId);
      await queryClient.invalidateQueries({ queryKey: ["client-share-links", params.id] });
      if (sharePath) setSharePath(null);
      pushToast({ title: "Client link revoked", description: "The public link can no longer be opened.", variant: "success" });
    } catch (err) {
      pushToast({ title: "Could not revoke link", description: err instanceof Error ? err.message : "Error", variant: "error" });
    }
  };

  const handleRegenerateBrief = async () => {
    setRegenerating(true);
    try {
      await api.regenerateBrief(params.id);
      await queryClient.invalidateQueries({ queryKey: ["project", params.id] });
      pushToast({
        title: "Project Brief Regenerated",
        description: "Created a new brief version incorporating client clarifications.",
        variant: "success",
      });
    } catch (err) {
      pushToast({
        title: "Regeneration failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setRegenerating(false);
    }
  };

  const handleDownloadQuestionsPdf = async () => {
    setDownloadingPdf(true);
    try {
      const { blob, filename } = await api.exportBrief(params.id, "pdf", false, "clarification");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      pushToast({
        title: "Client Questions PDF Downloaded",
        description: `Send ${filename} directly to your client (includes the online reply link).`,
        variant: "success",
      });
    } catch (err) {
      pushToast({
        title: "PDF export failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const copyAllQuestions = () => {
    const text = questions
      .map(
        (q, i) =>
          `${i + 1}. [${q.priority.toUpperCase()}] ${q.question_text}\n   Why it matters: ${q.reason}`
      )
      .join("\n\n");
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
    pushToast({ title: "Copied all client questions", variant: "success" });
  };

  return (
    <AppShell
      projectId={params.id}
      projectName={data?.project.name}
      title="Client Clarification Center"
      subtitle="Prioritized stakeholder questions, public client sharing, and brief regeneration"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            className="bg-[#172443] hover:bg-[#315EF5] text-white"
            onClick={handleDownloadQuestionsPdf}
            disabled={downloadingPdf || questions.length === 0}
          >
            <Download className="w-3.5 h-3.5" />
            {downloadingPdf ? "Preparing PDF..." : "Download Questions PDF"}
          </Button>
          <Button size="sm" variant="outline" onClick={handleShareLink}>
            <Link2 className="w-3.5 h-3.5 text-[#315EF5]" /> Share Client Link
          </Button>
          <Button size="sm" variant="outline" onClick={handleRegenerateBrief} disabled={regenerating}>
            <RefreshCw className={`w-3.5 h-3.5 text-[#20A779] ${regenerating ? "animate-spin" : ""}`} />
            {regenerating ? "Regenerating..." : "Regenerate Brief"}
          </Button>
          <Button size="sm" variant="outline" onClick={copyAllQuestions}>
            {copied ? <Check className="w-3.5 h-3.5 text-[#20A779]" /> : <Copy className="w-3.5 h-3.5" />}
            Copy Checklist
          </Button>
          <Button size="sm" onClick={() => setShowAdd(!showAdd)}>
            <Plus className="w-3.5 h-3.5" /> Add Question
          </Button>
        </div>
      }
    >
      <div className="space-y-4 max-w-4xl mx-auto">
        {sharePath && (
          <Card className="p-4 border-[#315EF5]/35 bg-[#EAF0FF]/60 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs font-mono uppercase text-[#315EF5] font-semibold">
                Public Client Clarification Link (No Account Needed)
              </p>
              <p className="text-xs font-mono text-ink truncate">{sharePath}</p>
              {shareExpiresAt && <p className="text-xs text-[#555F72]">Expires {new Date(shareExpiresAt).toLocaleString()}</p>}
            </div>
            <Link href={sharePath} target="_blank">
              <Button size="sm" variant="primary">
                Open Client Form
              </Button>
            </Link>
          </Card>
        )}

        <Card className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-ink">Client link access</h2>
              <p className="text-xs text-ink-secondary">Creating a fresh link revokes the previous link.</p>
            </div>
            <label className="flex items-center gap-2 text-xs text-ink-secondary">
              Link lifetime
              <select value={expiresInDays} onChange={(e) => setExpiresInDays(Number(e.target.value))} className="rounded-lg border border-border bg-surface px-2 py-1.5 text-ink">
                {[7, 30, 90, 180, 365].map((days) => <option key={days} value={days}>{days} days</option>)}
              </select>
            </label>
          </div>
          {(shareLinksData?.links || []).map((link) => (
            <div key={link.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
              <div className="text-xs text-ink-secondary">
                <Badge variant={link.status === "active" ? "mint" : "neutral"}>{link.status.toUpperCase()}</Badge>
                <span className="ml-2">Expires {new Date(link.expires_at).toLocaleString()}</span>
              </div>
              {link.status === "active" && <div className="flex gap-2"><Button size="sm" variant="outline" onClick={handleShareLink}><RefreshCw className="h-3.5 w-3.5" /> Renew</Button><Button size="sm" variant="outline" onClick={() => handleRevokeLink(link.id)}><Trash2 className="h-3.5 w-3.5" /> Revoke</Button></div>}
            </div>
          ))}
        </Card>

        {showAdd && (
          <Card className="p-5 space-y-3 border-[#315EF5]/40">
            <h3 className="font-heading font-bold text-sm text-ink">Add Client Question</h3>
            <form onSubmit={handleCreate} className="space-y-3">
              <Input
                required
                placeholder="Question to ask the client..."
                value={newQ.question_text}
                onChange={(e) => setNewQ({ ...newQ, question_text: e.target.value })}
              />
              <Textarea
                rows={2}
                placeholder="Reason / engineering impact..."
                value={newQ.reason}
                onChange={(e) => setNewQ({ ...newQ, reason: e.target.value })}
              />
              <div className="flex items-center justify-between">
                <select
                  value={newQ.priority}
                  onChange={(e) => setNewQ({ ...newQ, priority: e.target.value as PriorityLevel })}
                  className="h-9 rounded-xl border border-border bg-surface px-3 text-xs text-ink"
                >
                  <option value="critical">Critical (Before Build)</option>
                  <option value="high">Important</option>
                  <option value="medium">Optional (Medium)</option>
                  <option value="low">Optional (Low)</option>
                </select>
                <div className="flex gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setShowAdd(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" size="sm">
                    Save Question
                  </Button>
                </div>
              </div>
            </form>
          </Card>
        )}

        {isLoading ? (
          <Card className="p-8 text-center text-sm text-ink-secondary">Loading questions...</Card>
        ) : (
          questions.map((q, idx) => (
            <Card key={q.id} className="p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-lg bg-[#315EF5]/10 text-[#315EF5] font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <div className="space-y-1">
                    <p className="font-heading font-semibold text-sm text-ink">{q.question_text}</p>
                    <p className="text-xs text-ink-secondary">{q.reason}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <PriorityBadge priority={q.priority} />
                  {q.related_requirement_code && <Badge variant="blue">{q.related_requirement_code}</Badge>}
                  <Badge variant={q.status === "answered" ? "mint" : "amber"}>
                    {q.status.toUpperCase()}
                  </Badge>
                  <button
                    type="button"
                    onClick={() => handleDelete(q.id)}
                    aria-label={`Delete question ${idx + 1}`}
                    className="p-1.5 rounded-lg text-ink-secondary hover:text-[#E45D68] hover:bg-[#E45D68]/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-border">
                <Input
                  value={answers[q.id] ?? q.client_answer ?? ""}
                  onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                  placeholder="Record client's decision or answer..."
                  className="flex-1 h-9 text-xs"
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleSaveAnswer(q.id, q.client_answer || "")}
                >
                  Save Response
                </Button>
              </div>
            </Card>
          ))
        )}
      </div>
    </AppShell>
  );
}
