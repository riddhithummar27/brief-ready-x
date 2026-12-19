"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, Download, FileCode2, FileSpreadsheet, FileText, Shield, Ticket } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { useBriefStore } from "@/store/useBriefStore";

type ReportType = "brief" | "clarification" | "checklist" | "risk";

const REPORT_TYPES: Array<{ id: ReportType; label: string; desc: string }> = [
  { id: "brief", label: "Project Brief", desc: "Full 19-section executive project brief." },
  { id: "clarification", label: "Clarification Report", desc: "Prioritized client questions & evidence context." },
  { id: "checklist", label: "Requirement Checklist", desc: "Confirmed, unclear, missing & contradictory items." },
  { id: "risk", label: "Risk Assessment Report", desc: "ScopeShield risks, dependencies & mitigations." },
];

const FORMATS = [
  {
    id: "pdf" as const,
    label: "PDF Specification",
    desc: "Branded executive document with traceability table.",
    icon: FileText,
    badge: "RECOMMENDED",
  },
  {
    id: "docx" as const,
    label: "Microsoft Word (.docx)",
    desc: "Editable Word document for client sign-off.",
    icon: FileSpreadsheet,
    badge: "EDITABLE",
  },
  {
    id: "markdown" as const,
    label: "Markdown (.md)",
    desc: "Clean repo-ready documentation for GitHub or Notion.",
    icon: FileCode2,
    badge: "DOCS",
  },
  {
    id: "json" as const,
    label: "Structured JSON",
    desc: "Machine-readable schema for Jira/Linear automation.",
    icon: FileCode2,
    badge: "API",
  },
  {
    id: "txt" as const,
    label: "Plain Text (.txt)",
    desc: "Universal plain-text project brief.",
    icon: FileText,
    badge: "PLAIN",
  },
];

export default function ExportCenterPage({ params }: { params: { id: string } }) {
  const { pushToast } = useBriefStore();
  const [reportType, setReportType] = useState<ReportType>("brief");
  const [includeOriginal, setIncludeOriginal] = useState(true);
  const [busyFmt, setBusyFmt] = useState<string | null>(null);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busyProvider, setBusyProvider] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ["project", params.id],
    queryFn: () => api.getProject(params.id),
  });

  const handleExport = async (fmt: "pdf" | "docx" | "json" | "markdown" | "txt") => {
    setBusyFmt(fmt);
    try {
      const { blob, filename, textPreview } =
        reportType === "brief"
          ? await api.exportBrief(params.id, fmt, includeOriginal)
          : await api.exportBrief(params.id, fmt, includeOriginal, reportType);
      if (textPreview) setPreviewText(textPreview);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      pushToast({ title: `Downloaded ${filename}`, variant: "success" });
    } catch (err) {
      pushToast({
        title: "Export failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setBusyFmt(null);
    }
  };

  const handleCopyBrief = async () => {
    try {
      const { textPreview } =
        reportType === "brief"
          ? await api.exportBrief(params.id, "markdown", includeOriginal)
          : await api.exportBrief(params.id, "markdown", includeOriginal, reportType);
      if (textPreview) {
        await navigator.clipboard.writeText(textPreview);
        setPreviewText(textPreview);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
        pushToast({ title: "Copied complete Markdown brief to clipboard", variant: "success" });
      }
    } catch (err) {
      pushToast({
        title: "Copy failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    }
  };

  const handleIssueExport = async (provider: "jira" | "linear" | "github") => {
    setBusyProvider(provider);
    try {
      const { blob, filename } = await api.exportIssues(params.id, provider);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      pushToast({ title: `${provider[0].toUpperCase()}${provider.slice(1)} issue file downloaded`, description: "Import the file into your project tracker.", variant: "success" });
    } catch (err) {
      pushToast({ title: "Issue export failed", description: err instanceof Error ? err.message : "Error", variant: "error" });
    } finally {
      setBusyProvider(null);
    }
  };

  return (
    <AppShell
      projectId={params.id}
      projectName={data?.project.name}
      title="Export Center"
      subtitle="Generate real PDF, DOCX, JSON, Markdown, and plain-text project briefs"
      actions={
        <Button size="sm" onClick={handleCopyBrief}>
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? "Copied!" : "Copy Complete Brief"}
        </Button>
      }
    >
      <div className="max-w-5xl mx-auto space-y-6">
        <Card className="p-5 space-y-3 rounded-xl border-[#E2E6F0] bg-white dark:bg-[#172443]">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#315EF5]" />
            <h2 className="font-heading font-bold text-sm text-[#172443] dark:text-white">
              Select Report Type
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {REPORT_TYPES.map((rt) => {
              const active = reportType === rt.id;
              return (
                <button
                  key={rt.id}
                  type="button"
                  onClick={() => setReportType(rt.id)}
                  className={`text-left p-3.5 rounded-xl border-2 transition ${
                    active
                      ? "border-[#315EF5] bg-[#EAF0FF] dark:bg-[#315EF5]/20"
                      : "border-[#E2E6F0] dark:border-[#232F4F] bg-[#F7F8FA] dark:bg-[#1D2A4A] hover:border-[#315EF5]/40"
                  }`}
                >
                  <p className="text-xs font-bold text-[#172443] dark:text-white">{rt.label}</p>
                  <p className="text-[11px] text-[#555F72] dark:text-[#A1ABC2] mt-1">{rt.desc}</p>
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="p-4 flex items-center justify-between rounded-xl border-[#E2E6F0] bg-white dark:bg-[#172443]">
          <div>
            <p className="text-sm font-semibold text-[#172443] dark:text-white">Include Original Client Request</p>
            <p className="text-xs text-[#798398]">
              Embed verbatim source text inside exported deliverables for auditability.
            </p>
          </div>
          <input
            type="checkbox"
            checked={includeOriginal}
            onChange={(e) => setIncludeOriginal(e.target.checked)}
            className="w-5 h-5 accent-[#315EF5]"
          />
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {FORMATS.map((f) => {
            const Icon = f.icon;
            return (
              <Card key={f.id} className="p-5 flex flex-col justify-between gap-4 rounded-xl border-[#E2E6F0] bg-white dark:bg-[#172443]">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="w-9 h-9 rounded-xl bg-[#EAF0FF] text-[#315EF5] flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </div>
                    <Badge variant="blue">{f.badge}</Badge>
                  </div>
                  <h3 className="font-heading font-bold text-base text-[#172443] dark:text-white">{f.label}</h3>
                  <p className="text-xs text-[#555F72] dark:text-[#A1ABC2]">{f.desc}</p>
                </div>
                <Button
                  variant="outline"
                  disabled={busyFmt === f.id}
                  onClick={() => handleExport(f.id)}
                >
                  <Download className="w-4 h-4" />
                  {busyFmt === f.id ? "Generating..." : `Export ${f.id.toUpperCase()}`}
                </Button>
              </Card>
            );
          })}
        </div>

        <Card className="p-5 space-y-4 rounded-xl border-[#E2E6F0] bg-white dark:bg-[#172443]">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#EAF0FF] text-[#315EF5] flex items-center justify-center"><Ticket className="w-4 h-4" /></div>
            <div><h2 className="font-heading font-bold text-sm text-[#172443] dark:text-white">Export approved scope to an issue tracker</h2><p className="text-xs text-[#555F72] dark:text-[#A1ABC2] mt-1">Only client-approved requirements and linked deliverables are included. Download a file to import.</p></div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(["jira", "linear", "github"] as const).map((provider) => <Button key={provider} variant="outline" disabled={busyProvider !== null} onClick={() => handleIssueExport(provider)}>
              <Download className="w-4 h-4" /> {busyProvider === provider ? "Preparing…" : `Download ${provider === "github" ? "GitHub" : provider[0].toUpperCase() + provider.slice(1)} issues`}
            </Button>)}
          </div>
          <p className="text-[11px] text-[#798398]">Jira and Linear exports are CSV. GitHub export is JSON in issue title/body format; no tracker credentials are needed.</p>
        </Card>

        {previewText && (
          <Card className="p-5 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-heading font-bold text-sm text-ink">Export Output Preview</h3>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  navigator.clipboard.writeText(previewText);
                  pushToast({ title: "Copied preview text", variant: "success" });
                }}
              >
                <Copy className="w-3.5 h-3.5" /> Copy
              </Button>
            </div>
            <pre className="max-h-80 overflow-auto rounded-xl bg-background border border-border p-4 text-xs font-mono text-ink whitespace-pre-wrap">
              {previewText}
            </pre>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
