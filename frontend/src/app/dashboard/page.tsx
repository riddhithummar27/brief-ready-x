"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  HelpCircle,
  PlusCircle,
  Search,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { useBriefStore } from "@/store/useBriefStore";

function normalizeRiskLabel(risk?: string): "High" | "Medium" | "Low" {
  const v = (risk || "").toLowerCase();
  if (v === "high" || v === "critical") return "High";
  if (v === "low") return "Low";
  return "Medium";
}

function riskBadgeClass(risk: "High" | "Medium" | "Low"): string {
  if (risk === "High") return "bg-[#FFEDEC] text-[#680018] dark:bg-[#680018]/60 dark:text-[#FF9AA2]";
  if (risk === "Medium") return "bg-[#FFF5E5] text-[#462A00] dark:bg-[#462A00]/60 dark:text-[#F4C16A]";
  return "bg-[#E6F7F1] text-[#003826] dark:bg-[#003826]/60 dark:text-[#58E0AF]";
}

function scorePillClass(score: number): string {
  if (score >= 75) return "bg-[#E6F7F1] text-[#006C4C] dark:bg-[#003826]/60 dark:text-[#58E0AF]";
  if (score >= 50) return "bg-[#FFF5E5] text-[#845400] dark:bg-[#462A00]/60 dark:text-[#F4C16A]";
  return "bg-[#FFEDEC] text-[#AA3240] dark:bg-[#680018]/60 dark:text-[#FF9AA2]";
}

function barColorClass(score: number): string {
  if (score >= 80) return "bg-[#20A779]";
  if (score >= 60) return "bg-[#315EF5]";
  if (score >= 45) return "bg-[#E9A23B]";
  return "bg-[#E45D68]";
}

export default function DashboardPage() {
  const router = useRouter();
  const [demoLoading, setDemoLoading] = useState(false);
  const [selectedBreakdownId, setSelectedBreakdownId] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [riskFilter, setRiskFilter] = useState<"all" | "High" | "Medium" | "Low">("all");
  const { setActiveProjectId, pushToast } = useBriefStore();

  const { data, isLoading } = useQuery({
    queryKey: ["projects"],
    queryFn: api.listProjects,
  });

  const projects = useMemo(() => data?.projects || [], [data?.projects]);

  const avgScore = useMemo(() => {
    if (!projects.length) return 0;
    return Math.round(
      projects.reduce((acc, p) => acc + (p.completeness_score || 0), 0) / projects.length
    );
  }, [projects]);

  const unresolvedTotal = useMemo(
    () => projects.reduce((acc, p) => acc + (p.unresolved_questions_count ?? 0), 0),
    [projects]
  );

  const highRiskCount = useMemo(
    () => projects.filter((p) => normalizeRiskLabel(p.risk_level) === "High").length,
    [projects]
  );

  const breakdownRows = useMemo(() => {
    if (!projects.length) return [];

    if (selectedBreakdownId !== "all") {
      const match = projects.find((p) => p.id === selectedBreakdownId);
      const cats = match?.completeness_breakdown?.categories || [];
      if (cats.length > 0) {
        return cats.map((c) => ({
          label: c.category,
          score: Math.round(c.score),
        }));
      }
      return match
        ? [{ label: "Overall Completeness", score: Math.round(match.completeness_score || 0) }]
        : [];
    }

    // Aggregate average per category across all projects that supply breakdown categories
    const buckets = new Map<string, { total: number; count: number }>();
    for (const p of projects) {
      const cats = p.completeness_breakdown?.categories || [];
      for (const c of cats) {
        const prev = buckets.get(c.category) || { total: 0, count: 0 };
        buckets.set(c.category, { total: prev.total + c.score, count: prev.count + 1 });
      }
    }
    if (buckets.size === 0) {
      return projects.slice(0, 5).map((p) => ({
        label: p.name,
        score: Math.round(p.completeness_score || 0),
      }));
    }
    return Array.from(buckets.entries()).map(([label, v]) => ({
      label,
      score: Math.round(v.total / v.count),
    }));
  }, [projects, selectedBreakdownId]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      const risk = normalizeRiskLabel(p.risk_level);
      const matchQ =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.status || "").toLowerCase().includes(q);
      const matchRisk = riskFilter === "all" || risk === riskFilter;
      return matchQ && matchRisk;
    });
  }, [projects, searchQuery, riskFilter]);

  const handleLoadDemo = async () => {
    try {
      setDemoLoading(true);
      const detail = await api.loadDemoProject();
      setActiveProjectId(detail.project.id);
      router.push(`/projects/${detail.project.id}`);
    } catch (err) {
      pushToast({
        title: "Failed to load demo",
        description: err instanceof Error ? err.message : "Backend unavailable",
        variant: "error",
      });
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <AppShell>
      <div className="flex flex-col gap-8">
        {/* Top Welcome Header */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E2E6F0] dark:border-[#232F4F]">
          <div>
            <p className="text-xs font-semibold text-[#315EF5] uppercase tracking-wider mb-1">
              Requirement Intelligence Overview
            </p>
            <h1 className="font-headline font-bold text-3xl text-[#172443] dark:text-white tracking-tight">
              Your requirements, under control.
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
            <Button
              variant="outline"
              size="md"
              onClick={handleLoadDemo}
              disabled={demoLoading}
              className="rounded-lg border-[#C4C5D8] bg-white hover:bg-[#EAF0FF] text-[#172443]"
            >
              <Zap className="w-4 h-4 text-[#315EF5]" />
              {demoLoading ? "Loading Demo..." : "Try Live Demo"}
            </Button>
            <Link
              href="/analyze"
              className="inline-flex items-center justify-center gap-2 px-5 h-10 rounded-lg bg-[#315EF5] text-white text-sm font-semibold hover:bg-[#172443] transition-colors duration-150"
            >
              <PlusCircle className="w-4 h-4" />
              <span>New Analysis</span>
            </Link>
          </div>
        </header>

        {/* KPI Summary Strip */}
        <section aria-label="Workspace Metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <article className="bg-white dark:bg-[#172443] border border-[#E2E6F0] dark:border-[#232F4F] rounded-2xl p-6 flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#555F72] dark:text-[#A1ABC2]">
                Total Projects Analyzed
              </span>
              <BarChart3 className="w-4 h-4 text-[#315EF5]" />
            </div>
            <p className="font-headline font-bold text-[40px] leading-[46px] tracking-tight text-[#172443] dark:text-white tabular-nums mt-1">
              {projects.length}
            </p>
            <span className="text-[13px] text-[#006C4C] dark:text-[#58E0AF]">
              {projects.length === 1 ? "1 active workspace brief" : `${projects.length} session projects`}
            </span>
          </article>

          <article className="bg-white dark:bg-[#172443] border border-[#E2E6F0] dark:border-[#232F4F] rounded-2xl p-6 flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#555F72] dark:text-[#A1ABC2]">
                Avg. Completeness Score
              </span>
              <CheckCircle2 className="w-4 h-4 text-[#006C4C] dark:text-[#58E0AF]" />
            </div>
            <p className="font-headline font-bold text-[40px] leading-[46px] tracking-tight text-[#172443] dark:text-white tabular-nums mt-1">
              {avgScore}%
            </p>
            <span className="text-[13px] text-[#555F72] dark:text-[#A1ABC2]">
              Explainable evidence-based score
            </span>
          </article>

          <article className="bg-white dark:bg-[#172443] border border-[#E2E6F0] dark:border-[#232F4F] rounded-2xl p-6 flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#555F72] dark:text-[#A1ABC2]">
                Unresolved Questions
              </span>
              <HelpCircle className="w-4 h-4 text-[#845400] dark:text-[#F4C16A]" />
            </div>
            <p className="font-headline font-bold text-[40px] leading-[46px] tracking-tight text-[#172443] dark:text-white tabular-nums mt-1">
              {unresolvedTotal}
            </p>
            <span className="text-[13px] text-[#845400] dark:text-[#F4C16A]">
              Pending client clarification
            </span>
          </article>

          <article className="bg-white dark:bg-[#172443] border border-[#E2E6F0] dark:border-[#232F4F] rounded-2xl p-6 flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#555F72] dark:text-[#A1ABC2]">
                High-Risk Projects
              </span>
              <AlertTriangle className="w-4 h-4 text-[#AA3240] dark:text-[#FF9AA2]" />
            </div>
            <p className="font-headline font-bold text-[40px] leading-[46px] tracking-tight text-[#172443] dark:text-white tabular-nums mt-1">
              {highRiskCount}
            </p>
            <span className="text-[13px] text-[#AA3240] dark:text-[#FF9AA2]">
              Contradictions or scope creep
            </span>
          </article>
        </section>

        {/* Interactive Requirement Intelligence Breakdown + Recently Updated Briefs */}
        <section id="intelligence-chart" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <article className="lg:col-span-7 bg-white dark:bg-[#172443] border border-[#E2E6F0] dark:border-[#232F4F] rounded-2xl p-6 flex flex-col gap-4">
            <header className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-headline font-semibold text-lg text-[#172443] dark:text-white">
                  Requirement Intelligence Breakdown
                </h2>
                <p className="text-[13px] text-[#555F72] dark:text-[#A1ABC2]">
                  Category completeness across active workspace projects
                </p>
              </div>
              <select
                id="chart-project-select"
                value={selectedBreakdownId}
                onChange={(e) => setSelectedBreakdownId(e.target.value)}
                aria-label="Select project for breakdown"
                className="rounded-lg border border-[#C4C5D8] dark:border-[#3A4667] bg-white dark:bg-[#1D2A4A] px-3 py-1.5 text-xs font-semibold text-[#172443] dark:text-white focus:border-[#315EF5] focus:ring-2 focus:ring-[#315EF5]/30 focus:outline-none"
              >
                <option value="all">All Active Projects (Avg)</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </header>

            {breakdownRows.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-8 gap-3 border border-dashed border-[#E2E6F0] dark:border-[#3A4667] rounded-xl bg-[#F7F8FA] dark:bg-[#1D2A4A]/40 px-4">
                <p className="text-sm text-[#555F72] dark:text-[#A1ABC2]">
                  Analyze a requirement or load the Live Demo to populate category completeness scores.
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <Button size="sm" variant="outline" onClick={handleLoadDemo} disabled={demoLoading}>
                    {demoLoading ? "Loading..." : "Load Demo Sample"}
                  </Button>
                  <Link href="/analyze">
                    <Button size="sm">New Analysis</Button>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-4 pt-2">
                {breakdownRows.map((row) => (
                  <div key={row.label} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] text-[#20283A] dark:text-[#EAF0FF]">{row.label}</span>
                      <span className="font-mono text-xs text-[#172443] dark:text-white tabular-nums">
                        {row.score}%
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#F1F4FA] dark:bg-[#1D2A4A] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${barColorClass(row.score)}`}
                        style={{ width: `${Math.max(4, Math.min(100, row.score))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </article>

          <article
            id="recent-briefs"
            className="lg:col-span-5 bg-white dark:bg-[#172443] border border-[#E2E6F0] dark:border-[#232F4F] rounded-2xl p-6 flex flex-col gap-4"
          >
            <header className="flex items-center justify-between">
              <h2 className="font-headline font-semibold text-lg text-[#172443] dark:text-white">
                Recently Updated Briefs
              </h2>
              <span className="font-mono text-xs text-[#315EF5] dark:text-[#58C8E8]">Live Sync</span>
            </header>

            {projects.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-6 gap-2">
                <p className="text-sm text-[#555F72] dark:text-[#A1ABC2]">
                  No briefs created in this session yet.
                </p>
              </div>
            ) : (
              <ul className="flex flex-col divide-y divide-[#E2E6F0] dark:divide-[#232F4F]">
                {projects.slice(0, 4).map((p) => {
                  const qCount = p.unresolved_questions_count ?? 0;
                  return (
                    <li key={p.id} className="py-3 flex items-center justify-between gap-4">
                      <Link
                        href={`/projects/${p.id}/brief`}
                        onClick={() => setActiveProjectId(p.id)}
                        className="min-w-0 group"
                      >
                        <p className="text-sm font-semibold text-[#172443] dark:text-white group-hover:text-[#315EF5] truncate transition-colors">
                          {p.name}
                        </p>
                        <p className="text-[13px] text-[#555F72] dark:text-[#A1ABC2] truncate">
                          {p.category} &bull; {qCount} open {qCount === 1 ? "question" : "questions"}
                        </p>
                      </Link>
                      <span
                        className={`font-mono text-xs px-2.5 py-1 rounded-full tabular-nums shrink-0 ${scorePillClass(
                          p.completeness_score
                        )}`}
                      >
                        {p.completeness_score}%
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}

            <Link
              href="/analyze"
              className="mt-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#EAF0FF] dark:bg-[#23335A] text-[#172443] dark:text-white font-semibold text-xs hover:bg-[#315EF5] hover:text-white transition-colors duration-150"
            >
              Run New X-Ray Analysis
            </Link>
          </article>
        </section>

        {/* Recent Analyses Table */}
        <section id="recent-projects" className="flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-headline font-semibold text-lg text-[#172443] dark:text-white">
              Recent Requirement Analyses
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-[#555F72] absolute left-3 pointer-events-none" />
                <input
                  id="project-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search projects..."
                  aria-label="Search projects"
                  className="rounded-lg border border-[#C4C5D8] dark:border-[#3A4667] bg-white dark:bg-[#172443] pl-9 pr-3 py-1.5 text-[13px] text-[#20283A] dark:text-white placeholder:text-[#798398] focus:border-[#315EF5] focus:ring-2 focus:ring-[#315EF5]/30 focus:outline-none"
                />
              </div>
              <select
                id="risk-filter"
                value={riskFilter}
                onChange={(e) => setRiskFilter(e.target.value as "all" | "High" | "Medium" | "Low")}
                aria-label="Filter by risk level"
                className="rounded-lg border border-[#C4C5D8] dark:border-[#3A4667] bg-white dark:bg-[#172443] px-3 py-1.5 text-xs font-semibold text-[#172443] dark:text-white focus:border-[#315EF5] focus:ring-2 focus:ring-[#315EF5]/30 focus:outline-none"
              >
                <option value="all">All Risk Levels</option>
                <option value="High">High Risk</option>
                <option value="Medium">Medium Risk</option>
                <option value="Low">Low Risk</option>
              </select>
            </div>
          </div>

          <div className="w-full overflow-x-auto bg-white dark:bg-[#172443] border border-[#E2E6F0] dark:border-[#232F4F] rounded-2xl">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F1F4FA] dark:bg-[#1D2A4A] border-b border-[#E2E6F0] dark:border-[#232F4F]">
                <tr>
                  <th scope="col" className="px-6 py-3.5 text-xs font-semibold text-[#172443] dark:text-white">
                    Project Name
                  </th>
                  <th scope="col" className="px-6 py-3.5 text-xs font-semibold text-[#172443] dark:text-white">
                    Analysis Date
                  </th>
                  <th scope="col" className="px-6 py-3.5 text-xs font-semibold text-[#172443] dark:text-white">
                    Completeness
                  </th>
                  <th scope="col" className="px-6 py-3.5 text-xs font-semibold text-[#172443] dark:text-white">
                    Risk Level
                  </th>
                  <th scope="col" className="px-6 py-3.5 text-xs font-semibold text-[#172443] dark:text-white">
                    Unresolved
                  </th>
                  <th scope="col" className="px-6 py-3.5 text-xs font-semibold text-[#172443] dark:text-white">
                    Status
                  </th>
                  <th scope="col" className="px-6 py-3.5 text-xs font-semibold text-[#172443] dark:text-white">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6F0] dark:divide-[#232F4F]">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-8 text-center text-sm text-[#555F72] dark:text-[#A1ABC2]">
                      Loading requirement analyses...
                    </td>
                  </tr>
                ) : filteredProjects.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-10 text-center space-y-3">
                      <p className="text-sm text-[#555F72] dark:text-[#A1ABC2]">
                        {projects.length === 0
                          ? "No projects analyzed yet in this session."
                          : "No matching projects found."}
                      </p>
                      {projects.length === 0 && (
                        <div className="flex justify-center gap-2">
                          <Button size="sm" variant="outline" onClick={handleLoadDemo} disabled={demoLoading}>
                            {demoLoading ? "Loading..." : "Try Live Demo"}
                          </Button>
                          <Link href="/analyze">
                            <Button size="sm">New Analysis</Button>
                          </Link>
                        </div>
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredProjects.map((p) => {
                    const risk = normalizeRiskLabel(p.risk_level);
                    const qCount = p.unresolved_questions_count ?? 0;
                    const formattedDate = new Date(p.updated_at).toLocaleDateString("en-US", {
                      month: "short",
                      day: "2-digit",
                      year: "numeric",
                    });
                    return (
                      <tr
                        key={p.id}
                        className="hover:bg-[#F1F4FA] dark:hover:bg-[#1D2A4A]/60 transition-colors duration-150"
                      >
                        <td className="px-6 py-4 text-sm font-semibold text-[#172443] dark:text-white">
                          <div className="flex items-center gap-2">
                            <span>{p.name}</span>
                            {p.is_demo && (
                              <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-[#EAF0FF] text-[#315EF5]">
                                DEMO
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-[13px] text-[#555F72] dark:text-[#A1ABC2] tabular-nums">
                          {formattedDate}
                        </td>
                        <td className="px-6 py-4 font-mono text-xs text-[#172443] dark:text-white tabular-nums">
                          {p.completeness_score}%
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ${riskBadgeClass(
                              risk
                            )}`}
                          >
                            {risk}
                          </span>
                        </td>
                        <td className="px-6 py-4 font-mono text-xs text-[#20283A] dark:text-[#EAF0FF] tabular-nums">
                          {qCount} open
                        </td>
                        <td className="px-6 py-4 text-[13px] text-[#20283A] dark:text-[#EAF0FF] capitalize">
                          {p.status || "analyzed"}
                        </td>
                        <td className="px-6 py-4">
                          <Link
                            href={`/projects/${p.id}`}
                            onClick={() => setActiveProjectId(p.id)}
                            className="text-xs font-semibold text-[#315EF5] hover:text-[#172443] dark:hover:text-[#58C8E8]"
                          >
                            Inspect X-Ray
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
