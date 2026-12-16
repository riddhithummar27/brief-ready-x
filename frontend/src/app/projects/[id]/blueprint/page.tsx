"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Background,
  Controls,
  Edge,
  MarkerType,
  Node,
  ReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  Cpu,
  Database,
  Download,
  FileText,
  GitBranch,
  Layers,
  ListTodo,
  Plug,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Button, Card, cn } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { useBriefStore } from "@/store/useBriefStore";
import type { ProjectBlueprint } from "@/types/brief";

type BlueprintTab =
  | "readiness"
  | "stack"
  | "architecture"
  | "database"
  | "roadmap"
  | "integrations";

const LAYER_X: Record<string, number> = {
  client: 40,
  edge: 260,
  api: 320,
  data: 620,
  external: 620,
};

const LAYER_STYLE: Record<string, { border: string; bg: string }> = {
  client: { border: "#315EF5", bg: "#EAF0FF" },
  edge: { border: "#58C8E8", bg: "#ECFAFE" },
  api: { border: "#172443", bg: "#FFFFFF" },
  data: { border: "#20A779", bg: "#E6F7F1" },
  external: { border: "#A99AFB", bg: "#F4F1FF" },
};

export default function ProjectBlueprintPage({ params }: { params: { id: string } }) {
  const queryClient = useQueryClient();
  const { setActiveProjectId, pushToast } = useBriefStore();

  const [tab, setTab] = useState<BlueprintTab>("readiness");
  const [teamSize, setTeamSize] = useState(3);
  const [preferredStack, setPreferredStack] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [exportingFmt, setExportingFmt] = useState<string | null>(null);
  const [selectedArchNode, setSelectedArchNode] = useState<string | null>(null);
  const [roadmapDraft, setRoadmapDraft] = useState<ProjectBlueprint | null>(null);
  const [isSavingRoadmap, setIsSavingRoadmap] = useState(false);

  const projectQuery = useQuery({
    queryKey: ["project", params.id],
    queryFn: async () => {
      setActiveProjectId(params.id);
      return api.getProject(params.id);
    },
  });

  const blueprintQuery = useQuery({
    queryKey: ["project-blueprint", params.id],
    queryFn: () => api.getProjectBlueprint(params.id),
  });

  const bp: ProjectBlueprint | null =
    blueprintQuery.data?.blueprint || projectQuery.data?.blueprint || null;

  const { archNodes, archEdges } = useMemo(() => {
    if (!bp) return { archNodes: [] as Node[], archEdges: [] as Edge[] };
    const layerCounts: Record<string, number> = {};
    const nodes: Node[] = bp.architecture_nodes.map((n) => {
      const lyr = (n.layer || "api").toLowerCase();
      const idx = layerCounts[lyr] || 0;
      layerCounts[lyr] = idx + 1;
      const x = LAYER_X[lyr] ?? 320;
      const yOffset = lyr === "external" ? 210 : 30;
      const styleCfg = LAYER_STYLE[lyr] || LAYER_STYLE.api;
      const selected = selectedArchNode === n.id;
      return {
        id: n.id,
        position: { x, y: yOffset + idx * 115 },
        data: { label: `${n.label}${n.tech ? ` (${n.tech})` : ""}` },
        style: {
          background: selected ? "#172443" : styleCfg.bg,
          color: selected ? "#FFFFFF" : "#172443",
          border: `2px solid ${styleCfg.border}`,
          borderRadius: "12px",
          padding: "10px 14px",
          fontWeight: 600,
          fontSize: "12px",
          width: 220,
          boxShadow: "0 8px 18px -8px rgba(23,36,67,0.18)",
        },
      };
    });

    const edges: Edge[] = bp.architecture_edges.map((e, i) => ({
      id: `arch-e-${i}`,
      source: e.source,
      target: e.target,
      label: e.label || e.protocol,
      style: { stroke: "#315EF5", strokeWidth: 1.8 },
      markerEnd: { type: MarkerType.ArrowClosed, color: "#315EF5" },
    }));
    return { archNodes: nodes, archEdges: edges };
  }, [bp, selectedArchNode]);

  const { erNodes, erEdges } = useMemo(() => {
    if (!bp) return { erNodes: [] as Node[], erEdges: [] as Edge[] };
    const tables = bp.database_tables || [];
    const nodes: Node[] = tables.map((tbl, idx) => {
      const colSummary = tbl.columns
        .slice(0, 5)
        .map((c) => `${c.name}: ${c.data_type}${c.constraints ? ` [${c.constraints}]` : ""}`)
        .join("\n");
      return {
        id: tbl.name,
        position: { x: 40 + (idx % 3) * 280, y: 30 + Math.floor(idx / 3) * 190 },
        data: { label: `${tbl.name.toUpperCase()}\n${colSummary}` },
        style: {
          background: "#FFFFFF",
          color: "#172443",
          border: "1.5px solid #20A779",
          borderRadius: "12px",
          padding: "10px 12px",
          fontFamily: "monospace",
          fontSize: "11px",
          whiteSpace: "pre-line",
          width: 245,
          textAlign: "left",
        },
      };
    });

    const edges: Edge[] = [];
    const tableSet = new Set(tables.map((t) => t.name.toLowerCase()));
    const seenPairs = new Set<string>();
    tables.forEach((tbl) => {
      tbl.columns.forEach((col, cidx) => {
        const cStr = col.constraints || "";
        const cUp = cStr.toUpperCase();
        if (!(cUp.includes("FK") || cUp.includes("FOREIGN KEY") || cUp.includes("REFERENCES"))) return;
        const fkMatch = /(?:REFERENCES\s+|FK\s*->\s*)([A-Za-z0-9_]+)/i.exec(cStr);
        let targetTable = fkMatch
          ? tables.find((cand) => cand.name.toLowerCase() === fkMatch[1].toLowerCase())
          : undefined;
        if (!targetTable && col.name.endsWith("_id")) {
          const stem = col.name.slice(0, -3).toLowerCase();
          targetTable = tables.find((cand) => {
            const cn = cand.name.toLowerCase();
            return cn !== tbl.name.toLowerCase() && (cn === stem || cn === `${stem}s` || cn.includes(stem));
          });
        }
        if (targetTable && targetTable.name !== tbl.name && tableSet.has(targetTable.name.toLowerCase())) {
          const pairKey = `${targetTable.name}->${tbl.name}`;
          if (!seenPairs.has(pairKey)) {
            seenPairs.add(pairKey);
            edges.push({
              id: `er-${tbl.name}-${targetTable.name}-${cidx}`,
              source: targetTable.name,
              target: tbl.name,
              label: `1:N (${col.name})`,
              style: { stroke: "#20A779", strokeWidth: 1.8 },
              markerEnd: { type: MarkerType.ArrowClosed, color: "#20A779" },
            });
          }
        }
      });
    });
    return { erNodes: nodes, erEdges: edges };
  }, [bp]);

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      await api.generateProjectBlueprint(params.id, {
        team_size: teamSize,
        preferred_stack: preferredStack.trim(),
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["project-blueprint", params.id] }),
        queryClient.invalidateQueries({ queryKey: ["project", params.id] }),
      ]);
      pushToast({
        title: "Technical Blueprint Generated",
        description: "Created architecture, database schema, task roadmap, and readiness report.",
        variant: "success",
      });
    } catch (err) {
      pushToast({
        title: "Blueprint generation failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveRoadmap = async () => {
    if (!roadmapDraft) return;
    setIsSavingRoadmap(true);
    try {
      await api.updateProjectBlueprint(params.id, roadmapDraft);
      setRoadmapDraft(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["project-blueprint", params.id] }),
        queryClient.invalidateQueries({ queryKey: ["project", params.id] }),
      ]);
      pushToast({ title: "Roadmap saved", description: "Task edits and progress are now in the project history.", variant: "success" });
    } catch (err) {
      pushToast({ title: "Roadmap could not be saved", description: err instanceof Error ? err.message : "Save failed.", variant: "error" });
    } finally {
      setIsSavingRoadmap(false);
    }
  };

  const handleExport = async (fmt: "pdf" | "markdown" | "json") => {
    setExportingFmt(fmt);
    try {
      const { blob, filename } = await api.exportBlueprintReport(params.id, fmt);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      pushToast({
        title: "Readiness Report Downloaded",
        description: `Saved ${filename}`,
        variant: "success",
      });
    } catch (err) {
      pushToast({
        title: "Export failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setExportingFmt(null);
    }
  };

  const handleCopyText = async (label: string, text: string) => {
    await navigator.clipboard.writeText(text);
    pushToast({ title: `${label} copied to clipboard`, variant: "success" });
  };

  const project = projectQuery.data?.project;
  const activeArchDetails = bp?.architecture_nodes.find((n) => n.id === selectedArchNode);

  return (
    <AppShell
      projectId={params.id}
      projectName={project?.name}
      title="AI Project Blueprint & Development Roadmap"
      subtitle={
        project
          ? `${project.name} — Architecture, Database ER, Tech Stack, Tasks & Readiness Report`
          : "Loading project..."
      }
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/projects/${params.id}`}>
            <Button size="sm" variant="outline">
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Analysis
            </Button>
          </Link>
          {bp && (
            <>
              <Button
                size="sm"
                variant="outline"
                disabled={Boolean(exportingFmt)}
                onClick={() => handleExport("markdown")}
              >
                <FileText className="w-3.5 h-3.5" /> Markdown
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={Boolean(exportingFmt)}
                onClick={() => handleExport("json")}
              >
                <Code2 className="w-3.5 h-3.5" /> JSON
              </Button>
              <Button
                id="export-readiness-pdf-btn"
                size="sm"
                disabled={Boolean(exportingFmt)}
                onClick={() => handleExport("pdf")}
              >
                <Download className="w-3.5 h-3.5" />
                {exportingFmt === "pdf" ? "Exporting..." : "Readiness PDF"}
              </Button>
            </>
          )}
        </div>
      }
    >
      <div className="space-y-5">
        {/* Controls Bar */}
        <Card className="p-4 flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-end gap-3 flex-1">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-ink-secondary">
                Engineering Team Size
              </span>
              <select
                value={teamSize}
                onChange={(e) => setTeamSize(Number(e.target.value))}
                className="rounded-lg border border-border bg-white dark:bg-[#172443] px-3 py-1.5 text-xs font-semibold text-ink"
              >
                {[1, 2, 3, 4, 5, 6, 8].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? "Engineer" : "Engineers"}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 flex-1 min-w-[220px] max-w-sm">
              <span className="text-[11px] font-semibold text-ink-secondary">
                Preferred Stack (Optional)
              </span>
              <input
                type="text"
                value={preferredStack}
                onChange={(e) => setPreferredStack(e.target.value)}
                placeholder="e.g., Next.js, FastAPI, PostgreSQL..."
                className="rounded-lg border border-border bg-white dark:bg-[#172443] px-3 py-1.5 text-xs text-ink"
              />
            </label>
          </div>
          <Button
            id="generate-blueprint-btn"
            onClick={handleGenerate}
            disabled={isGenerating}
          >
            {bp ? <RefreshCw className={cn("w-4 h-4", isGenerating && "animate-spin")} /> : <Sparkles className="w-4 h-4" />}
            <span>
              {isGenerating
                ? "Generating Technical Blueprint..."
                : bp
                ? "Regenerate Blueprint"
                : "Generate Project Blueprint"}
            </span>
          </Button>
        </Card>

        {!bp ? (
          <Card className="p-10 text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-[#EAF0FF] text-[#315EF5] flex items-center justify-center">
              <Layers className="w-6 h-6" />
            </div>
            <div className="max-w-xl mx-auto space-y-1.5">
              <h2 className="font-headline font-bold text-lg text-[#172443] dark:text-white">
                Turn Verified Requirements into an Actionable Engineering Roadmap
              </h2>
              <p className="text-sm text-ink-secondary">
                Generate domain-matched tech stack recommendations, interactive system architecture and ER diagrams, database tables, phased development tasks, effort estimates, API specifications, and a downloadable Development Readiness Report.
              </p>
            </div>
            <div>
              <Button onClick={handleGenerate} disabled={isGenerating}>
                <Sparkles className="w-4 h-4" />
                {isGenerating ? "Generating Technical Blueprint..." : "Generate Project Blueprint"}
              </Button>
            </div>
          </Card>
        ) : (
          <>
            {/* Summary Metrics Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <Card className="p-4 space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                  Development Readiness
                </p>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-headline font-bold text-xl text-ink">
                    {bp.readiness_report.readiness_score}/100
                  </span>
                  <Badge
                    variant={
                      bp.readiness_report.readiness_status.startsWith("Ready")
                        ? "mint"
                        : bp.readiness_report.readiness_status.startsWith("Blocked")
                        ? "coral"
                        : "amber"
                    }
                  >
                    {bp.readiness_report.readiness_status.split("—")[0].trim()}
                  </Badge>
                </div>
                <p className="text-[11px] text-ink-secondary">
                  {bp.readiness_report.confirmed_count} confirmed • {bp.readiness_report.approved_count} client-approved
                </p>
              </Card>

              <Card className="p-4 space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                  Effort &amp; Timeline
                </p>
                <p className="font-headline font-bold text-xl text-[#315EF5]">
                  {bp.effort.total_estimated_hours} hrs (~{bp.effort.estimated_duration_weeks} wks)
                </p>
                <p className="text-[11px] text-ink-secondary">
                  Complexity: {bp.effort.overall_complexity} • {bp.modules.length} phases
                </p>
              </Card>

              <Card className="p-4 space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                  Architecture &amp; Schema
                </p>
                <p className="font-headline font-bold text-xl text-ink">
                  {bp.architecture_nodes.length} Nodes • {bp.database_tables.length} Tables
                </p>
                <p className="text-[11px] text-ink-secondary">
                  {bp.api_integrations.length} external APIs / integrations mapped
                </p>
              </Card>

              <Card className="p-4 space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                  Pre-Build Blockers
                </p>
                <p
                  className={cn(
                    "font-headline font-bold text-xl",
                    bp.readiness_report.unresolved_blockers_count > 0
                      ? "text-[#AA3240]"
                      : "text-[#006C4C]"
                  )}
                >
                  {bp.readiness_report.unresolved_blockers_count} Blockers
                </p>
                <p className="text-[11px] text-ink-secondary line-clamp-2">
                  {bp.domain_summary}
                </p>
              </Card>
            </div>

            {/* Interactive Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-border pb-3">
              {(
                [
                  { id: "readiness", label: "Readiness Report", icon: CheckCircle2 },
                  { id: "stack", label: "Tech Stack", icon: Cpu },
                  { id: "architecture", label: "System Architecture", icon: GitBranch },
                  { id: "database", label: "Database & ER", icon: Database },
                  { id: "roadmap", label: "Tasks & Timeline", icon: ListTodo },
                  { id: "integrations", label: "APIs & Feasibility", icon: Plug },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors",
                      active
                        ? "bg-[#315EF5] text-white"
                        : "bg-white dark:bg-[#172443] border border-border text-ink-secondary hover:text-ink"
                    )}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {item.label}
                  </button>
                );
              })}
            </div>

            {/* TAB 1: DEVELOPMENT READINESS REPORT */}
            {tab === "readiness" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <Card className="lg:col-span-7 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-headline font-bold text-base text-ink">
                      Development Readiness Summary
                    </h3>
                    <Badge variant="blue">{bp.domain_summary}</Badge>
                  </div>
                  <p className="text-sm text-ink-secondary leading-relaxed">
                    {bp.readiness_report.executive_summary}
                  </p>

                  <div className="space-y-2 pt-2 border-t border-border">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                      Verified &amp; Approved Scope ({bp.readiness_report.approved_requirements_summary.length})
                    </h4>
                    <ul className="space-y-1.5">
                      {bp.readiness_report.approved_requirements_summary.map((line, i) => (
                        <li key={i} className="text-xs text-ink flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#20A779] shrink-0 mt-0.5" />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </Card>

                <div className="lg:col-span-5 space-y-4">
                  <Card className="p-5 space-y-3">
                    <h3 className="font-headline font-bold text-sm text-ink flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-[#E9A23B]" />
                      Blocking Decisions Before Sprint 1 ({bp.readiness_report.blocking_decisions.length})
                    </h3>
                    {bp.readiness_report.blocking_decisions.length === 0 ? (
                      <p className="text-xs text-[#006C4C]">
                        Zero critical blocking decisions remaining.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {bp.readiness_report.blocking_decisions.map((b, i) => (
                          <li
                            key={i}
                            className="text-xs rounded-lg border border-[#E45D68]/30 bg-[#FFEDEC] text-[#AA3240] px-3 py-2"
                          >
                            {b}
                          </li>
                        ))}
                      </ul>
                    )}
                  </Card>

                  <Card className="p-5 space-y-3">
                    <h3 className="font-headline font-bold text-sm text-ink">
                      Pre-Development Gate Checklist
                    </h3>
                    <ul className="space-y-2">
                      {bp.readiness_report.pre_dev_checklist.map((c, i) => (
                        <li key={i} className="text-xs text-ink flex items-start gap-2">
                          <span className="w-4 h-4 rounded border border-border inline-flex items-center justify-center shrink-0 text-[10px] font-mono">
                            {i + 1}
                          </span>
                          <span>{c}</span>
                        </li>
                      ))}
                    </ul>
                  </Card>
                </div>
              </div>
            )}

            {/* TAB 2: AI TECH STACK RECOMMENDER */}
            {tab === "stack" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {bp.tech_stack.map((item, idx) => (
                  <Card key={idx} className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#315EF5]">
                          {item.layer}
                        </p>
                        <h3 className="font-headline font-bold text-base text-ink mt-0.5">
                          {item.recommended_tech}
                        </h3>
                      </div>
                      <div className="flex flex-wrap gap-1 justify-end">
                        {item.requirement_codes.map((code) => (
                          <Badge key={code} variant="navy">
                            {code}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <p className="text-xs text-ink-secondary leading-relaxed">{item.rationale}</p>
                    {item.alternatives.length > 0 && (
                      <p className="text-[11px] text-ink-secondary pt-2 border-t border-border">
                        <span className="font-semibold text-ink">Alternatives:</span>{" "}
                        {item.alternatives.join(" • ")}
                      </p>
                    )}
                  </Card>
                ))}
              </div>
            )}

            {/* TAB 3: SYSTEM ARCHITECTURE GENERATOR */}
            {tab === "architecture" && (
              <div className="space-y-4">
                <Card className="overflow-hidden">
                  <div className="p-3 border-b border-border flex items-center justify-between bg-surface-subtle/50">
                    <span className="text-xs font-semibold text-ink">
                      Interactive Component Architecture Diagram (click any component to inspect)
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleCopyText("Architecture Mermaid", bp.architecture_mermaid)}
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy Mermaid Code
                    </Button>
                  </div>
                  <div className="h-[460px] w-full bg-[#F7F8FA]">
                    <ReactFlow
                      nodes={archNodes}
                      edges={archEdges}
                      fitView
                      onNodeClick={(_, node) =>
                        setSelectedArchNode((prev) => (prev === node.id ? null : node.id))
                      }
                    >
                      <Background color="#E2E6F0" gap={20} />
                      <Controls />
                    </ReactFlow>
                  </div>
                </Card>

                {activeArchDetails && (
                  <Card className="p-4 border-[#315EF5]/40 bg-[#EAF0FF]/40">
                    <div className="flex items-center justify-between">
                      <h4 className="font-headline font-bold text-sm text-ink">
                        {activeArchDetails.label} ({activeArchDetails.tech})
                      </h4>
                      <Badge variant="blue">{activeArchDetails.layer.toUpperCase()}</Badge>
                    </div>
                    <p className="text-xs text-ink-secondary mt-1">
                      {activeArchDetails.description}
                    </p>
                  </Card>
                )}

                <Card className="p-4 space-y-2">
                  <p className="text-xs font-semibold text-ink">Mermaid Architecture Source</p>
                  <pre className="text-[11px] font-mono bg-[#0F1629] text-[#E2E8F0] p-3.5 rounded-lg overflow-x-auto">
                    {bp.architecture_mermaid}
                  </pre>
                </Card>
              </div>
            )}

            {/* TAB 4: DATABASE SCHEMA DESIGNER & ER DIAGRAM */}
            {tab === "database" && (
              <div className="space-y-5">
                <Card className="overflow-hidden">
                  <div className="p-3 border-b border-border flex items-center justify-between bg-surface-subtle/50">
                    <span className="text-xs font-semibold text-ink">
                      Entity-Relationship (ER) Diagram
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleCopyText("ER Diagram Mermaid", bp.er_mermaid)}
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy Mermaid ER
                    </Button>
                  </div>
                  <div className="h-[420px] w-full bg-[#F7F8FA]">
                    <ReactFlow nodes={erNodes} edges={erEdges} fitView>
                      <Background color="#E2E6F0" gap={20} />
                      <Controls />
                    </ReactFlow>
                  </div>
                </Card>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {bp.database_tables.map((tbl) => (
                    <Card key={tbl.name} className="p-5 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-mono font-bold text-sm text-[#172443] dark:text-white">
                            {tbl.name}
                          </h3>
                          <p className="text-xs text-ink-secondary">{tbl.purpose}</p>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {tbl.related_requirement_codes.map((c) => (
                            <Badge key={c} variant="mint">
                              {c}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <div className="overflow-x-auto border border-border rounded-lg">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-surface-subtle/60 text-ink-secondary text-[11px]">
                            <tr>
                              <th className="px-2.5 py-1.5">Column</th>
                              <th className="px-2.5 py-1.5">Type</th>
                              <th className="px-2.5 py-1.5">Constraints</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border font-mono text-[11px]">
                            {tbl.columns.map((col) => (
                              <tr key={col.name}>
                                <td className="px-2.5 py-1.5 font-semibold">{col.name}</td>
                                <td className="px-2.5 py-1.5 text-ink-secondary">{col.data_type}</td>
                                <td className="px-2.5 py-1.5 text-[#315EF5]">{col.constraints || "—"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 5: TASK BREAKDOWN & EFFORT / TIMELINE */}
            {tab === "roadmap" && (
              <div className="space-y-5">
                <div className="flex justify-end gap-2">
                  {roadmapDraft ? (
                    <>
                      <Button size="sm" variant="outline" onClick={() => setRoadmapDraft(null)} disabled={isSavingRoadmap}>Cancel edits</Button>
                      <Button size="sm" onClick={handleSaveRoadmap} disabled={isSavingRoadmap}>
                        {isSavingRoadmap ? "Saving roadmap…" : "Save roadmap"}
                      </Button>
                    </>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => setRoadmapDraft(JSON.parse(JSON.stringify(bp)))}>
                      Edit tasks and progress
                    </Button>
                  )}
                </div>
                <Card className="p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-headline font-bold text-base text-ink flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#315EF5]" />
                      Effort &amp; Timeline Estimate
                    </h3>
                    <Badge variant="blue">{bp.effort.recommended_team}</Badge>
                  </div>
                  <p className="text-xs text-[#845400] bg-[#FFF5E5] border border-[#E9A23B]/40 rounded-lg px-3 py-2">
                    {bp.effort.client_deadline_note}
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                    {(roadmapDraft?.effort.milestones || bp.effort.milestones).map((ms, i) => (
                      <div key={i} className="rounded-xl border border-border p-3.5 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[11px] font-bold text-[#315EF5]">
                            {ms.phase}
                          </span>
                          {roadmapDraft ? (
                            <label className="flex items-center gap-1 text-[11px] text-ink-secondary">
                              <input type="number" min="0.5" max="52" step="0.5" value={ms.duration_weeks}
                                onChange={(e) => setRoadmapDraft((prev) => prev && ({ ...prev, effort: { ...prev.effort, milestones: prev.effort.milestones.map((item, ix) => ix === i ? { ...item, duration_weeks: Number(e.target.value) || 0.5 } : item) } }))}
                                className="w-16 rounded border border-border bg-white px-1.5 py-1 text-xs text-ink" /> wks
                            </label>
                          ) : <Badge variant="neutral">{ms.duration_weeks} wks</Badge>}
                        </div>
                        <p className="font-semibold text-xs text-ink">{ms.title}</p>
                        <p className="text-[11px] text-ink-secondary">
                          Exit: {ms.exit_criteria}
                        </p>
                      </div>
                    ))}
                  </div>
                </Card>

                <div className="space-y-4">
                  {bp.modules.map((mod, midx) => (
                    <Card key={midx} className="p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                        <div>
                          <h3 className="font-headline font-bold text-sm text-ink">
                            {mod.module_name}
                          </h3>
                          <p className="text-xs text-ink-secondary">{mod.objective}</p>
                        </div>
                        <span className="font-mono text-xs font-semibold text-[#315EF5]">
                          {mod.tasks.reduce((acc, t) => acc + t.estimated_hours, 0)} hrs
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {(roadmapDraft?.modules[midx]?.tasks || mod.tasks).map((task, taskIndex) => (
                          <div
                            key={task.id}
                            className="rounded-lg border border-border p-3.5 space-y-1.5 bg-surface-subtle/30"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              {roadmapDraft ? (
                                <div className="flex flex-1 flex-wrap items-center gap-2">
                                  <span className="font-mono text-[#315EF5] text-xs">{task.id}</span>
                                  <input aria-label={`Task title ${task.id}`} value={task.title}
                                    onChange={(e) => setRoadmapDraft((prev) => prev && ({ ...prev, modules: prev.modules.map((item, ix) => ix === midx ? { ...item, tasks: item.tasks.map((t, ti) => ti === taskIndex ? { ...t, title: e.target.value } : t) } : item) }))}
                                    className="min-w-[180px] flex-1 rounded border border-border bg-white px-2 py-1 text-xs font-semibold text-ink" />
                                  <select aria-label={`Task progress ${task.id}`} value={task.status || "todo"}
                                    onChange={(e) => setRoadmapDraft((prev) => prev && ({ ...prev, modules: prev.modules.map((item, ix) => ix === midx ? { ...item, tasks: item.tasks.map((t, ti) => ti === taskIndex ? { ...t, status: e.target.value as "todo" | "in_progress" | "complete" } : t) } : item) }))}
                                    className="rounded border border-border bg-white px-2 py-1 text-xs text-ink">
                                    <option value="todo">To do</option><option value="in_progress">In progress</option><option value="complete">Complete</option>
                                  </select>
                                </div>
                              ) : <span className="font-semibold text-xs text-ink"><span className="font-mono text-[#315EF5] mr-1.5">{task.id}</span>{task.title}</span>}
                              <div className="flex items-center gap-1.5">
                                {task.related_requirement_codes.map((c) => (
                                  <Badge key={c} variant="navy">
                                    {c}
                                  </Badge>
                                ))}
                                {!roadmapDraft && (
                                  <Badge
                                    variant={
                                      task.status === "complete"
                                        ? "mint"
                                        : task.status === "in_progress"
                                          ? "blue"
                                          : "neutral"
                                    }
                                  >
                                    {task.status === "complete"
                                      ? "COMPLETE"
                                      : task.status === "in_progress"
                                        ? "IN PROGRESS"
                                        : "TO DO"}
                                  </Badge>
                                )}
                                {roadmapDraft ? <label className="flex items-center gap-1 text-xs text-ink-secondary"><input aria-label={`Effort hours ${task.id}`} type="number" min="1" max="500" value={task.estimated_hours}
                                  onChange={(e) => setRoadmapDraft((prev) => prev && ({ ...prev, modules: prev.modules.map((item, ix) => ix === midx ? { ...item, tasks: item.tasks.map((t, ti) => ti === taskIndex ? { ...t, estimated_hours: Math.max(1, Number(e.target.value) || 1) } : t) } : item) }))}
                                  className="w-16 rounded border border-border bg-white px-1.5 py-1 text-xs text-ink" />h</label> : <Badge variant="neutral">{task.estimated_hours}h</Badge>}
                              </div>
                            </div>
                            <p className="text-xs text-ink-secondary">{task.description}</p>
                            {task.acceptance_criteria && (
                              <p className="text-[11px] text-[#006C4C]">
                                Acceptance Criteria: {task.acceptance_criteria}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 6: APIs & TECHNICAL FEASIBILITY */}
            {tab === "integrations" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <Card className="lg:col-span-6 p-5 space-y-3">
                  <h3 className="font-headline font-bold text-sm text-ink flex items-center gap-1.5">
                    <Plug className="w-4 h-4 text-[#315EF5]" />
                    API &amp; External Integration Plan ({bp.api_integrations.length})
                  </h3>
                  {bp.api_integrations.length === 0 ? (
                    <p className="text-xs text-ink-secondary">
                      No external third-party APIs required for confirmed scope.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {bp.api_integrations.map((apiSpec, idx) => (
                        <div key={idx} className="rounded-lg border border-border p-3.5 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-xs text-ink">{apiSpec.name}</span>
                            <div className="flex items-center gap-1.5">
                              <Badge variant="violet">{apiSpec.direction}</Badge>
                              {apiSpec.is_blocking_decision && (
                                <Badge variant="coral">Needs Decision</Badge>
                              )}
                            </div>
                          </div>
                          <p className="text-xs text-ink-secondary">{apiSpec.purpose}</p>
                          <p className="text-[11px] font-mono text-ink-secondary">
                            Auth: {apiSpec.auth_method} • {apiSpec.endpoints_or_events.join(", ")}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                <Card className="lg:col-span-6 p-5 space-y-3">
                  <h3 className="font-headline font-bold text-sm text-ink flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-[#E45D68]" />
                    Technical Feasibility &amp; Challenges ({bp.feasibility.length})
                  </h3>
                  <div className="space-y-3">
                    {bp.feasibility.map((f, idx) => (
                      <div key={idx} className="rounded-lg border border-border p-3.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-xs text-ink">{f.area}</span>
                          <Badge
                            variant={
                              f.severity === "critical"
                                ? "coral"
                                : f.severity === "high"
                                ? "amber"
                                : "neutral"
                            }
                          >
                            {f.severity.toUpperCase()}
                          </Badge>
                        </div>
                        <p className="text-xs text-ink-secondary">{f.challenge}</p>
                        <p className="text-[11px] text-[#006C4C]">
                          Mitigation: {f.mitigation}
                        </p>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
