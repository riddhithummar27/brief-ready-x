"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Edit3,
  FileEdit,
  GitBranch,
  HelpCircle,
  Layers,
  LockKeyhole,
  Mail,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Badge,
  Button,
  Card,
  ClassificationBadge,
  Input,
  PriorityBadge,
  Textarea,
  cn,
} from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { useBriefStore } from "@/store/useBriefStore";
import type {
  PriorityLevel,
  RequirementClassification,
  RequirementRecord,
} from "@/types/brief";

type WorkspaceTab = "overview" | "confirmed" | "unclear" | "missing" | "assumption" | "contradictory" | "council";

interface HighlightSpan {
  start: number;
  end: number;
  reqId: string;
  classification: RequirementClassification;
  code: string;
}

function HighlightedSourceText({
  rawText,
  requirements,
  selectedReqId,
  onSelectReq,
}: {
  rawText: string;
  requirements: RequirementRecord[];
  selectedReqId: string | null;
  onSelectReq: (reqId: string) => void;
}) {
  const spans = useMemo(() => {
    const raw: HighlightSpan[] = [];
    for (const r of requirements) {
      for (const ev of r.evidence || []) {
        if (
          ev.verified_in_source &&
          typeof ev.start_offset === "number" &&
          typeof ev.end_offset === "number" &&
          ev.end_offset > ev.start_offset &&
          ev.end_offset <= rawText.length
        ) {
          raw.push({
            start: ev.start_offset,
            end: ev.end_offset,
            reqId: r.id,
            classification: r.classification,
            code: r.code,
          });
        }
      }
    }
    raw.sort((a, b) => a.start - b.start);
    // Deduplicate overlaps cleanly
    const clean: HighlightSpan[] = [];
    let cursor = 0;
    for (const s of raw) {
      if (s.start >= cursor) {
        clean.push(s);
        cursor = s.end;
      }
    }
    return clean;
  }, [rawText, requirements]);

  if (!rawText) {
    return <p className="text-sm text-ink-secondary italic">No original request text recorded.</p>;
  }

  const segments: React.ReactNode[] = [];
  let pos = 0;
  spans.forEach((s, idx) => {
    if (s.start > pos) {
      segments.push(<span key={`txt-${idx}`}>{rawText.slice(pos, s.start)}</span>);
    }
    const active = selectedReqId === s.reqId;
    const colorCls =
      s.classification === "confirmed"
        ? "bg-[#27B889]/20 border-b-2 border-[#27B889] hover:bg-[#27B889]/30"
        : s.classification === "unclear"
        ? "bg-[#E9AA45]/25 border-b-2 border-[#E9AA45] hover:bg-[#E9AA45]/35"
        : "bg-[#E87979]/25 border-b-2 border-[#E87979] hover:bg-[#E87979]/35";
    segments.push(
      <mark
        key={`hl-${s.reqId}-${idx}`}
        onClick={() => onSelectReq(s.reqId)}
        title={`Click to inspect ${s.code}`}
        className={cn(
          "cursor-pointer rounded px-0.5 text-ink transition-all",
          colorCls,
          active && "ring-2 ring-[#4169E1] font-medium"
        )}
      >
        {rawText.slice(s.start, s.end)}
      </mark>
    );
    pos = s.end;
  });
  if (pos < rawText.length) {
    segments.push(<span key="txt-end">{rawText.slice(pos)}</span>);
  }

  return <div className="text-sm leading-7 whitespace-pre-wrap text-ink">{segments}</div>;
}

export function AnalysisWorkspace({
  projectId,
  initialTab = "overview",
}: {
  projectId: string;
  initialTab?: WorkspaceTab;
}) {
  const queryClient = useQueryClient();
  const { selectedRequirementId, setSelectedRequirementId, setActiveProjectId, pushToast } =
    useBriefStore();

  const [tab, setTab] = useState<WorkspaceTab>(initialTab);
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"code" | "priority" | "confidence">("code");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Partial<RequirementRecord>>({});
  const [showAddForm, setShowAddForm] = useState(false);
  const [isFreezingScope, setIsFreezingScope] = useState(false);
  const [newReq, setNewReq] = useState({
    title: "",
    description: "",
    classification: "confirmed" as RequirementClassification,
    priority: "medium" as PriorityLevel,
    clarification: "",
    evidence_quote: "",
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ["project", projectId],
    queryFn: async () => {
      setActiveProjectId(projectId);
      return api.getProject(projectId);
    },
  });

  const requirements = useMemo(() => data?.requirements || [], [data?.requirements]);

  const counts = useMemo(
    () => ({
      all: requirements.length,
      confirmed: requirements.filter((r) => r.classification === "confirmed").length,
      unclear: requirements.filter((r) => r.classification === "unclear").length,
      missing: requirements.filter((r) => r.classification === "missing").length,
      assumption: requirements.filter((r) => r.classification === "assumption").length,
      contradictory: requirements.filter((r) => r.classification === "contradictory").length,
    }),
    [requirements]
  );

  const filteredReqs = useMemo(() => {
    const prioWeight: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1 };
    return requirements
      .filter((r) => (tab === "overview" ? true : r.classification === tab))
      .filter((r) => (priorityFilter === "all" ? true : r.priority === priorityFilter))
      .filter((r) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          r.title.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.code.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === "priority") return (prioWeight[b.priority] || 0) - (prioWeight[a.priority] || 0);
        if (sortBy === "confidence") return b.confidence - a.confidence;
        return a.code.localeCompare(b.code);
      });
  }, [requirements, tab, priorityFilter, search, sortBy]);

  const handleSelectFromHighlight = (reqId: string) => {
    setSelectedRequirementId(reqId);
    setExpandedIds((prev) => ({ ...prev, [reqId]: true }));
    setTab("overview");
    const el = document.getElementById(`req-card-${reqId}`);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const handleSaveEdit = async (reqId: string) => {
    try {
      await api.updateRequirement(reqId, {
        title: editDraft.title,
        description: editDraft.description,
        classification: editDraft.classification,
        priority: editDraft.priority,
        clarification: editDraft.clarification,
      });
      await queryClient.invalidateQueries({ queryKey: ["project", projectId] });
      setEditingId(null);
      pushToast({ title: "Requirement updated", variant: "success" });
    } catch (err) {
      pushToast({
        title: "Update failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    }
  };

  const handleResolve = async (req: RequirementRecord) => {
    const nextStatus = req.status === "resolved" ? "open" : "resolved";
    try {
      await api.updateRequirement(req.id, { status: nextStatus });
      await queryClient.invalidateQueries({ queryKey: ["project", projectId] });
      pushToast({
        title: nextStatus === "resolved" ? `${req.code} marked resolved` : `${req.code} reopened`,
        variant: "success",
      });
    } catch (err) {
      pushToast({
        title: "Action failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    }
  };

  const handleDelete = async (req: RequirementRecord) => {
    try {
      await api.deleteRequirement(req.id);
      await queryClient.invalidateQueries({ queryKey: ["project", projectId] });
      pushToast({ title: `Deleted ${req.code}`, variant: "default" });
    } catch (err) {
      pushToast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    }
  };

  const handleAddRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createRequirement(projectId, newReq);
      await queryClient.invalidateQueries({ queryKey: ["project", projectId] });
      setShowAddForm(false);
      setNewReq({
        title: "",
        description: "",
        classification: "confirmed",
        priority: "medium",
        clarification: "",
        evidence_quote: "",
      });
      pushToast({ title: "Requirement added", variant: "success" });
    } catch (err) {
      pushToast({
        title: "Could not add requirement",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    }
  };

  const handleCopySummary = async () => {
    if (!data) return;
    const approved = new Set(data.collaboration?.approved_requirement_codes || []);
    const approvedItems = requirements.filter((r) => approved.has(r.code));
    const confirmedItems = requirements.filter((r) => r.classification === "confirmed");
    const openItems = requirements.filter((r) => r.classification !== "confirmed" && r.status !== "resolved");
    const topRisks = [...risks].sort((a, b) => {
      const weight: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1 };
      return (weight[b.severity] || 0) - (weight[a.severity] || 0);
    }).slice(0, 3);
    const nextStep = client_questions.find((q) => q.status !== "answered" && q.status !== "dismissed");
    const text = [
      `${data.project.name} — Project Update`,
      data.project.summary || "Project analysis and scope status.",
      `Readiness: ${data.project.completeness_score}% complete`,
      `Client-approved scope: ${approvedItems.length} requirement(s)`,
      `Confirmed in request: ${confirmedItems.length} requirement(s)`,
      `Open decisions: ${openItems.length}`,
      "",
      ...(openItems.length ? ["Needs client confirmation:", ...openItems.slice(0, 5).map((r) => `- ${r.title}${r.clarification ? ` — ${r.clarification}` : ""}`), ""] : ["No unresolved requirement decisions remain.", ""]),
      ...(topRisks.length ? ["Current risks:", ...topRisks.map((risk) => `- ${risk.name} (${risk.severity}) — ${risk.recommended_action}`), ""] : []),
      ...(nextStep ? [`Next step: ${nextStep.question_text}`] : ["Next step: Confirm the approved scope and schedule kickoff."]),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      pushToast({ title: "Client update copied", description: "Ready to paste into email or a project chat.", variant: "success" });
    } catch {
      pushToast({ title: "Could not copy client update", description: "Allow clipboard access and try again.", variant: "error" });
    }
  };

  const handleFreezeScope = async () => {
    setIsFreezingScope(true);
    try {
      const result = await api.freezeProjectScope(projectId);
      await queryClient.invalidateQueries({ queryKey: ["project", projectId] });
      pushToast({
        title: `Scope baseline v${result.baseline.version} saved`,
        description: `${result.baseline.requirements.length} client-approved requirements captured. New scope alerts will reference this baseline.`,
        variant: "success",
      });
    } catch (err) {
      pushToast({ title: "Could not freeze scope", description: err instanceof Error ? err.message : "Please try again.", variant: "error" });
    } finally {
      setIsFreezingScope(false);
    }
  };

  const handleDownloadQuestionsPdf = async () => {
    try {
      const { blob, filename } = await api.exportBrief(projectId, "pdf", false, "clarification");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      pushToast({
        title: "Client Questions PDF Downloaded",
        description: `Send ${filename} to your client (includes the online reply link).`,
        variant: "success",
      });
    } catch (err) {
      pushToast({
        title: "Questions PDF failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    }
  };

  if (isLoading) {
    return (
      <AppShell projectId={projectId} title="Loading Workspace...">
        <Card className="p-10 text-center text-sm text-ink-secondary">
          Hydrating evidence-grounded project workspace...
        </Card>
      </AppShell>
    );
  }

  if (error || !data) {
    return (
      <AppShell projectId={projectId} title="Workspace Not Found">
        <Card className="p-10 text-center space-y-3">
          <p className="text-sm text-[#C94848]">
            {error instanceof Error ? error.message : "Unable to load project."}
          </p>
          <Link href="/dashboard">
            <Button>Back to Dashboard</Button>
          </Link>
        </Card>
      </AppShell>
    );
  }

  const { project, original_request, risks, dependencies, client_questions } = data;
  const unresolvedCount = requirements.filter(
    (r) => r.classification !== "confirmed" && r.status !== "resolved"
  ).length;
  const approvedCodes = data.collaboration?.approved_requirement_codes || [];
  const latestScopeBaseline = data.collaboration?.scope_baselines?.slice(-1)[0];

  return (
    <AppShell
      projectId={project.id}
      projectName={project.name}
      title={project.name}
      subtitle={`${project.category} • ${project.is_demo ? "LIVE DEMO WORKSPACE" : "ANALYZED PROJECT"}`}
      actions={
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={handleCopySummary}>
            <Copy className="w-3.5 h-3.5" /> Client Update
          </Button>
          <Button size="sm" variant="outline" onClick={handleDownloadQuestionsPdf}>
            <HelpCircle className="w-3.5 h-3.5 text-[#315EF5]" /> Questions PDF
          </Button>
          <Link href={`/projects/${project.id}/send-mail`}>
            <Button
              size="sm"
              variant="outline"
              className="border-[#20A779]/50 text-[#006C4C] hover:bg-[#E6F7F1]"
            >
              <Mail className="w-3.5 h-3.5 text-[#20A779]" /> Send Mail
            </Button>
          </Link>
          <Link href={`/projects/${project.id}/blueprint`}>
            <Button
              size="sm"
              variant="outline"
              className="border-[#315EF5]/50 text-[#315EF5] hover:bg-[#EAF0FF]"
            >
              <Layers className="w-3.5 h-3.5 text-[#315EF5]" /> Blueprint
            </Button>
          </Link>
          <Link href={`/projects/${project.id}/brief`}>
            <Button size="sm" variant="outline">
              <FileEdit className="w-3.5 h-3.5" /> Brief Editor
            </Button>
          </Link>
          <Link href={`/projects/${project.id}/export`}>
            <Button size="sm">
              <Download className="w-3.5 h-3.5" /> Export
            </Button>
          </Link>
        </div>
      }
    >
      <div className="space-y-4">
        <Card className="flex flex-wrap items-center justify-between gap-3 border-[#315EF5]/20 bg-white p-4">
          <div className="flex min-w-0 items-start gap-3">
            <div className="mt-0.5 rounded-lg bg-[#EAF0FF] p-2 text-[#315EF5]"><LockKeyhole className="h-4 w-4" /></div>
            <div>
              <h2 className="text-sm font-semibold text-ink">Scope baseline</h2>
              <p className="mt-0.5 text-xs text-ink-secondary">
                {latestScopeBaseline
                  ? `Version ${latestScopeBaseline.version} · ${latestScopeBaseline.requirements.length} approved requirements · frozen ${new Date(latestScopeBaseline.frozen_at).toLocaleDateString()}`
                  : `${approvedCodes.length} client-approved requirement(s) ready to capture as the agreed starting scope.`}
              </p>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={handleFreezeScope} disabled={isFreezingScope || approvedCodes.length === 0}>
            <LockKeyhole className="h-3.5 w-3.5" />
            {isFreezingScope ? "Saving…" : latestScopeBaseline ? "Save new baseline" : "Freeze approved scope"}
          </Button>
        </Card>
        {/* Three-Column Analysis Workspace */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN: Original Client Request with Clickable Highlighted Quotes */}
          <Card className="xl:col-span-4 p-5 space-y-4 xl:sticky xl:top-20">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="font-heading font-bold text-sm text-ink">Original Client Request</h2>
                <p className="text-[11px] text-ink-secondary">
                  Click any highlighted phrase to inspect its requirement
                </p>
              </div>
              <Badge variant="neutral">{original_request?.source_type?.toUpperCase() || "TEXT"}</Badge>
            </div>

            <div className="flex flex-wrap gap-2 text-[10px] font-mono">
              <span className="px-2 py-0.5 rounded bg-[#27B889]/20 text-ink">Confirmed</span>
              <span className="px-2 py-0.5 rounded bg-[#E9AA45]/25 text-ink">Unclear</span>
              <span className="px-2 py-0.5 rounded bg-[#E87979]/25 text-ink">Contradictory</span>
            </div>

            <div className="max-h-[540px] overflow-y-auto pr-1">
              <HighlightedSourceText
                rawText={original_request?.raw_text || ""}
                requirements={requirements}
                selectedReqId={selectedRequirementId}
                onSelectReq={handleSelectFromHighlight}
              />
            </div>
          </Card>

          {/* CENTER COLUMN: AI Analysis Results & Editable Requirement Cards */}
          <div className="xl:col-span-5 space-y-4">
            {/* Tabs */}
            <Card className="p-2 flex flex-wrap gap-1">
              {(
                [
                  { id: "overview", label: `Overview (${counts.all})` },
                  { id: "confirmed", label: `Confirmed (${counts.confirmed})` },
                  { id: "unclear", label: `Unclear (${counts.unclear})` },
                  { id: "missing", label: `Missing (${counts.missing})` },
                  { id: "assumption", label: `Assumptions (${counts.assumption})` },
                  { id: "contradictory", label: `Contradictions (${counts.contradictory})` },
                  { id: "council", label: `Agent Council (${data.agent_council?.length || 6})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-medium transition",
                    tab === t.id
                      ? "bg-[#111B35] text-white dark:bg-[#4169E1]"
                      : "text-ink-secondary hover:text-ink hover:bg-background"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </Card>

            {/* Search, Filter, Sort & Add */}
            <Card className="p-3 flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[160px]">
                <Search className="w-3.5 h-3.5 text-ink-secondary absolute left-3 top-3" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search requirements..."
                  className="h-9 pl-8 text-xs"
                />
              </div>
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                aria-label="Filter by priority"
                className="h-9 rounded-xl border border-border bg-surface px-2.5 text-xs text-ink"
              >
                <option value="all">All Priorities</option>
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as "code" | "priority" | "confidence")}
                aria-label="Sort requirements"
                className="h-9 rounded-xl border border-border bg-surface px-2.5 text-xs text-ink"
              >
                <option value="code">Sort: ID</option>
                <option value="priority">Sort: Priority</option>
                <option value="confidence">Sort: Confidence</option>
              </select>
              <Button size="sm" variant="outline" onClick={() => setShowAddForm(!showAddForm)}>
                <Plus className="w-3.5 h-3.5" /> Add
              </Button>
            </Card>

            {showAddForm && (
              <Card className="p-4 border-[#4169E1]/40 space-y-3">
                <h3 className="font-heading font-bold text-sm text-ink">Add Custom Requirement</h3>
                <form onSubmit={handleAddRequirement} className="space-y-3">
                  <Input
                    required
                    placeholder="Requirement title"
                    value={newReq.title}
                    onChange={(e) => setNewReq({ ...newReq, title: e.target.value })}
                  />
                  <Textarea
                    required
                    rows={2}
                    placeholder="Detailed description"
                    value={newReq.description}
                    onChange={(e) => setNewReq({ ...newReq, description: e.target.value })}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={newReq.classification}
                      onChange={(e) =>
                        setNewReq({
                          ...newReq,
                          classification: e.target.value as RequirementClassification,
                        })
                      }
                      className="h-9 rounded-xl border border-border bg-surface px-2.5 text-xs text-ink"
                    >
                      <option value="confirmed">Confirmed</option>
                      <option value="unclear">Unclear</option>
                      <option value="missing">Missing</option>
                      <option value="assumption">Assumption</option>
                      <option value="contradictory">Contradictory</option>
                    </select>
                    <select
                      value={newReq.priority}
                      onChange={(e) =>
                        setNewReq({ ...newReq, priority: e.target.value as PriorityLevel })
                      }
                      className="h-9 rounded-xl border border-border bg-surface px-2.5 text-xs text-ink"
                    >
                      <option value="critical">Critical</option>
                      <option value="high">High</option>
                      <option value="medium">Medium</option>
                      <option value="low">Low</option>
                    </select>
                  </div>
                  <Input
                    placeholder="Source quote (optional)"
                    value={newReq.evidence_quote}
                    onChange={(e) => setNewReq({ ...newReq, evidence_quote: e.target.value })}
                  />
                  <div className="flex justify-end gap-2">
                    <Button type="button" size="sm" variant="ghost" onClick={() => setShowAddForm(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" size="sm">
                      Save Requirement
                    </Button>
                  </div>
                </form>
              </Card>
            )}

            {/* Multi-Agent Council OR Requirement Cards */}
            {tab === "council" ? (
              <div className="space-y-3">
                <Card className="p-4 bg-gradient-to-r from-[#172443] to-[#315EF5] text-white border-none">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-widest text-[#58C8E8]">
                        Multi-Agent Verification Council
                      </p>
                      <h3 className="font-heading font-bold text-base mt-0.5">
                        6 Specialized AI Perspectives Cross-Checking This Brief
                      </h3>
                    </div>
                    <Badge variant="mint">VERIFIED</Badge>
                  </div>
                </Card>

                {(data.agent_council || []).map((agent) => (
                  <Card key={agent.agent_id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-bold uppercase text-[#315EF5]">
                            {agent.agent_id}
                          </span>
                          <h4 className="font-heading font-bold text-sm text-ink">{agent.name}</h4>
                        </div>
                        <p className="text-[11px] text-ink-secondary">{agent.role}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Badge variant="blue">{agent.findings_count} findings</Badge>
                        <Badge variant="mint">{agent.status.toUpperCase()}</Badge>
                      </div>
                    </div>

                    <p className="text-xs text-ink leading-relaxed">{agent.summary}</p>

                    {agent.highlights.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {agent.highlights.map((h, i) => (
                          <span
                            key={i}
                            className="text-[11px] font-mono px-2 py-0.5 rounded-lg bg-[#EAF0FF] text-[#172443] dark:bg-[#1D2B4A] dark:text-white"
                          >
                            {h}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[11px] text-ink-secondary pt-1 border-t border-border">
                      <span>{agent.validation_note}</span>
                      <span className="font-mono">{agent.duration_seconds}s</span>
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
            <div className="space-y-3">
              {filteredReqs.length === 0 ? (
                <Card className="p-8 text-center text-sm text-ink-secondary">
                  No requirements match the current filter.
                </Card>
              ) : (
                filteredReqs.map((r) => {
                  const isExpanded = expandedIds[r.id] ?? true;
                  const isEditing = editingId === r.id;
                  const isSelected = selectedRequirementId === r.id;

                  return (
                    <Card
                      key={r.id}
                      id={`req-card-${r.id}`}
                      className={cn(
                        "p-4 space-y-3 transition-all",
                        isSelected && "ring-2 ring-[#4169E1]",
                        r.status === "resolved" && "opacity-80"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-mono font-semibold text-[#4169E1]">
                              {r.code}
                            </span>
                            <ClassificationBadge classification={r.classification} />
                            <PriorityBadge priority={r.priority} />
                            {r.status === "resolved" && <Badge variant="mint">RESOLVED</Badge>}
                            {r.status === "needs_review" && (
                              <Badge variant="coral">UNVERIFIED QUOTE</Badge>
                            )}
                          </div>
                          <h3 className="font-heading font-bold text-sm sm:text-base text-ink">
                            {r.title}
                          </h3>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedIds((prev) => ({ ...prev, [r.id]: !isExpanded }))
                          }
                          className="p-1.5 rounded-lg hover:bg-background text-ink-secondary"
                          aria-label="Toggle requirement details"
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="space-y-3 pt-1">
                          {isEditing ? (
                            <div className="space-y-2.5 bg-background p-3 rounded-xl border border-border">
                              <Input
                                value={editDraft.title ?? r.title}
                                onChange={(e) =>
                                  setEditDraft({ ...editDraft, title: e.target.value })
                                }
                              />
                              <Textarea
                                rows={2}
                                value={editDraft.description ?? r.description}
                                onChange={(e) =>
                                  setEditDraft({ ...editDraft, description: e.target.value })
                                }
                              />
                              <div className="grid grid-cols-2 gap-2">
                                <select
                                  value={editDraft.classification ?? r.classification}
                                  onChange={(e) =>
                                    setEditDraft({
                                      ...editDraft,
                                      classification: e.target.value as RequirementClassification,
                                    })
                                  }
                                  className="h-9 rounded-xl border border-border bg-surface px-2.5 text-xs text-ink"
                                >
                                  <option value="confirmed">Confirmed</option>
                                  <option value="unclear">Unclear</option>
                                  <option value="missing">Missing</option>
                                      <option value="assumption">Assumption</option>
                                  <option value="contradictory">Contradictory</option>
                                </select>
                                <select
                                  value={editDraft.priority ?? r.priority}
                                  onChange={(e) =>
                                    setEditDraft({
                                      ...editDraft,
                                      priority: e.target.value as PriorityLevel,
                                    })
                                  }
                                  className="h-9 rounded-xl border border-border bg-surface px-2.5 text-xs text-ink"
                                >
                                  <option value="critical">Critical</option>
                                  <option value="high">High</option>
                                  <option value="medium">Medium</option>
                                  <option value="low">Low</option>
                                </select>
                              </div>
                              <Input
                                placeholder="Clarification / resolution note"
                                value={editDraft.clarification ?? r.clarification}
                                onChange={(e) =>
                                  setEditDraft({ ...editDraft, clarification: e.target.value })
                                }
                              />
                              <div className="flex justify-end gap-2">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setEditingId(null)}
                                >
                                  Cancel
                                </Button>
                                <Button size="sm" onClick={() => handleSaveEdit(r.id)}>
                                  Save Changes
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <p className="text-sm text-ink leading-relaxed">{r.description}</p>

                              {r.evidence?.length > 0 && (
                                <div className="space-y-1.5">
                                  {r.evidence.map((ev, i) => (
                                    <div
                                      key={ev.id || i}
                                      className="rounded-xl bg-background border border-border px-3 py-2 text-xs"
                                    >
                                      <div className="flex items-center justify-between mb-1 font-mono text-[10px] text-ink-secondary">
                                        <span>ORIGINAL QUOTATION</span>
                                        <span
                                          className={
                                            ev.verified_in_source
                                              ? "text-[#1A8A65]"
                                              : "text-[#C94848]"
                                          }
                                        >
                                          {ev.verified_in_source
                                            ? "Verified in source"
                                            : "Needs verification"}
                                        </span>
                                      </div>
                                      <p className="italic text-ink">&ldquo;{ev.quote}&rdquo;</p>
                                    </div>
                                  ))}
                                </div>
                              )}

                              <div className="text-xs text-ink-secondary space-y-1">
                                <p>
                                  <strong className="text-ink">AI Reasoning:</strong> {r.reasoning}
                                </p>
                                {r.clarification && (
                                  <p>
                                    <strong className="text-[#4169E1]">Suggested Clarification:</strong>{" "}
                                    {r.clarification}
                                  </p>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
                                <span className="text-[11px] font-mono text-ink-secondary">
                                  Confidence: {Math.round(r.confidence * 100)}%
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => {
                                      setEditingId(r.id);
                                      setEditDraft(r);
                                    }}
                                  >
                                    <Edit3 className="w-3.5 h-3.5" /> Edit
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant={r.status === "resolved" ? "outline" : "mint"}
                                    onClick={() => handleResolve(r)}
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    {r.status === "resolved" ? "Reopen" : "Resolve"}
                                  </Button>
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(r)}
                                    aria-label={`Delete ${r.code}`}
                                    className="p-1.5 rounded-lg text-ink-secondary hover:text-[#E87979] hover:bg-[#E87979]/10"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </Card>
                  );
                })
              )}
            </div>
            )}
          </div>

          {/* RIGHT COLUMN: AI Intelligence Panel */}
          <div className="xl:col-span-3 space-y-4 xl:sticky xl:top-20">
            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono uppercase text-ink-secondary">
                  Brief Completeness
                </span>
                <ShieldCheck className="w-4 h-4 text-[#27B889]" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-heading font-extrabold text-3xl text-ink">
                  {project.completeness_score}
                </span>
                <span className="text-xs font-mono text-ink-secondary">/ 100</span>
              </div>
              <div className="h-2 w-full rounded-full bg-background overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#4169E1] to-[#27B889] transition-all"
                  style={{ width: `${project.completeness_score}%` }}
                />
              </div>
              <p className="text-xs text-ink-secondary leading-relaxed">
                {project.completeness_explanation}
              </p>
              <Link href={`/projects/${project.id}/completeness`} className="block">
                <Button size="sm" variant="outline" className="w-full">
                  View Rule-Based Breakdown
                </Button>
              </Link>
            </Card>

            <Card className="p-5 space-y-3">
              <h3 className="font-heading font-bold text-sm text-ink flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-[#E9AA45]" /> Unresolved Decisions ({unresolvedCount})
              </h3>
              <p className="text-xs text-ink-secondary">
                {client_questions.filter((q) => q.status === "pending").length} client questions
                awaiting stakeholder confirmation.
              </p>
              <Link href={`/projects/${project.id}/questions`} className="block">
                <Button size="sm" variant="outline" className="w-full">
                  Open Client Questions
                </Button>
              </Link>
            </Card>

            <Card className="p-5 space-y-3">
              <h3 className="font-heading font-bold text-sm text-ink flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#E87979]" /> Critical Risks ({risks.length})
              </h3>
              <div className="space-y-2">
                {risks.slice(0, 3).map((rk) => (
                  <div key={rk.id} className="rounded-xl bg-background border border-border p-2.5">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-ink truncate">{rk.name}</span>
                      <PriorityBadge priority={rk.severity} />
                    </div>
                    <p className="text-[11px] text-ink-secondary mt-1 line-clamp-2">{rk.reason}</p>
                  </div>
                ))}
              </div>
              <Link href={`/projects/${project.id}/scope-creep`} className="block">
                <Button size="sm" variant="outline" className="w-full">
                  Scope Creep Radar
                </Button>
              </Link>
            </Card>

            <Card className="p-5 space-y-3">
              <h3 className="font-heading font-bold text-sm text-ink flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-[#4169E1]" /> Dependencies ({dependencies.length})
              </h3>
              <div className="space-y-1.5 text-xs text-ink-secondary">
                {dependencies.slice(0, 3).map((d) => (
                  <div key={d.id} className="flex items-center justify-between gap-2">
                    <span className="truncate">
                      {d.source_node} &rarr; {d.target_node}
                    </span>
                    {d.is_blocker && <Badge variant="coral">BLOCKER</Badge>}
                  </div>
                ))}
              </div>
              <Link href={`/projects/${project.id}/dependencies`} className="block">
                <Button size="sm" variant="outline" className="w-full">
                  Interactive Dependency Graph
                </Button>
              </Link>
            </Card>

            <Card className="p-5 space-y-2.5 bg-[#111B35] text-white border-none">
              <p className="text-xs font-mono text-[#7FA0FF] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> NEXT ACTIONS
              </p>
              <ul className="space-y-1.5 text-xs text-white/85">
                {(project.completeness_breakdown?.recommended_next_actions || []).slice(0, 3).map((act, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#27B889] shrink-0 mt-0.5" />
                    <span>{act}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
