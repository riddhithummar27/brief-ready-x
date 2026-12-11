"use client";

import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  GitCompare,
  Loader2,
  PlusCircle,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import type { RequirementRecord } from "@/types/brief";

interface AffectedRequirementItem {
  code: string;
  title: string;
  classification: string;
  impact_type: "modified" | "conflict" | "extends" | "deprecated" | "already_covered";
  current_state: string;
  proposed_state: string;
  evidence_quote?: string;
}

interface EffortBreakdownRow {
  area: string;
  task: string;
  min_days: number;
  max_days: number;
  story_points: number;
  rationale: string;
}

interface ImpactResult {
  proposed_change: string;
  target_requirement_code?: string | null;
  change_type?: string;
  scope_delta: string;
  affected_requirements?: AffectedRequirementItem[];
  contradictions_or_conflicts?: string[];
  effort_breakdown?: EffortBreakdownRow[];
  effort_estimate: {
    delta_story_points: string;
    engineering_days_range: string;
    confidence_level?: string;
    confidence_note: string;
  };
  complexity_shift: string;
  completeness_impact?: {
    current_score: number;
    estimated_delta: string;
    projected_score: number;
    explanation: string;
  };
  risk_and_cost_impact?: {
    baseline_risk_level: string;
    projected_risk_level: string;
    new_or_amplified_risks: string[];
    cost_drivers: string[];
  };
  testing_impact: string[];
  new_or_affected_dependencies: string[];
  timeline_impact: string;
  side_by_side_comparison: { dimension: string; original: string; proposed: string }[];
  transparent_assumptions: string[];
  recommended_client_questions: string[];
  grounding_verification?: {
    analyzed_requirements_count: number;
    verified_requirement_refs: string[];
    dropped_unverified_refs: number;
    math_verified: boolean;
    breakdown_sum_days: string;
    breakdown_sum_points: number;
    answered_questions_checked: number;
  };
}

const CHANGE_TYPE_LABELS: Record<string, { label: string; variant: "blue" | "mint" | "amber" | "coral" }> = {
  already_in_scope: { label: "ALREADY IN SCOPE", variant: "mint" },
  requirement_modification: { label: "REQUIREMENT MODIFICATION", variant: "blue" },
  new_feature: { label: "SCOPE EXPANSION", variant: "amber" },
  scope_reduction: { label: "SCOPE REDUCTION", variant: "mint" },
  security_compliance: { label: "SECURITY & COMPLIANCE", variant: "amber" },
  integration_change: { label: "INTEGRATION CHANGE", variant: "blue" },
  conflict_detected: { label: "CONFLICT DETECTED", variant: "coral" },
};

export default function ImpactPreviewPage({ params }: { params: { id: string } }) {
  const queryClient = useQueryClient();
  const [proposal, setProposal] = useState("");
  const [targetReqCode, setTargetReqCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ImpactResult | null>(null);
  const [addedQuestions, setAddedQuestions] = useState<Record<number, boolean>>({});
  const [addingIdx, setAddingIdx] = useState<number | null>(null);

  const { data } = useQuery({
    queryKey: ["project", params.id],
    queryFn: () => api.getProject(params.id),
  });

  const requirements = useMemo(() => data?.requirements || [], [data?.requirements]);

  const selectedBaselineReq: RequirementRecord | undefined = useMemo(
    () => requirements.find((r) => r.code === targetReqCode),
    [requirements, targetReqCode]
  );

  // Build project-specific quick What-If scenarios directly from real project requirements
  const dynamicScenarios = useMemo(() => {
    const items: Array<{ label: string; text: string; targetCode?: string }> = [];
    const unclear = requirements.find((r) => r.classification === "unclear");
    const missing = requirements.find((r) => r.classification === "missing");
    const confirmed = requirements.find((r) => r.classification === "confirmed");

    if (unclear) {
      items.push({
        label: `Expand ${unclear.code}: ${unclear.title}`,
        text: `Define full production edge cases, permissions, and audit logging for ${unclear.title} (${unclear.code}).`,
        targetCode: unclear.code,
      });
    }
    if (missing) {
      items.push({
        label: `Resolve ${missing.code}: ${missing.title}`,
        text: `Include ${missing.title} in initial MVP launch scope instead of deferring it.`,
        targetCode: missing.code,
      });
    }
    if (confirmed) {
      items.push({
        label: `Modify ${confirmed.code}`,
        text: `Change ${confirmed.code} (${confirmed.title}) to also support role-based approval workflows and audit history.`,
        targetCode: confirmed.code,
      });
    }
    return items;
  }, [requirements]);

  const handleEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proposal.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    setAddedQuestions({});
    try {
      const res = (await api.previewImpact(
        params.id,
        proposal.trim(),
        targetReqCode || undefined
      )) as unknown as ImpactResult;
      setResult(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Impact evaluation failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleAddQuestion = async (idx: number, questionText: string) => {
    setAddingIdx(idx);
    try {
      await api.createQuestion(params.id, {
        question_text: questionText,
        reason: `Identified during What-If simulation: "${result?.proposed_change || proposal}"`,
        priority: "high",
        related_requirement_code: result?.affected_requirements?.[0]?.code || targetReqCode || undefined,
      });
      setAddedQuestions((prev) => ({ ...prev, [idx]: true }));
      queryClient.invalidateQueries({ queryKey: ["project", params.id] });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to add client question.");
    } finally {
      setAddingIdx(null);
    }
  };

  const changeMeta = CHANGE_TYPE_LABELS[result?.change_type || "new_feature"] || {
    label: "SCOPE ANALYSIS",
    variant: "blue" as const,
  };

  return (
    <AppShell
      projectId={params.id}
      projectName={data?.project.name}
      title="What-If Simulator"
      subtitle="Grounded impact evaluation verified against your real requirements, evidence quotes, and itemized engineering tasks"
    >
      <div className="max-w-5xl mx-auto space-y-6">
        <Card className="p-6 space-y-4 bg-white border-[#E2E6F0]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-heading font-bold text-base text-[#172443]">
                Simulate Scope or Requirement Change
              </h2>
              <p className="text-xs text-[#555F72]">
                Cross-checked against {requirements.length} project requirement(s), source quotes,
                risks, and answered client decisions.
              </p>
            </div>
            <Badge variant="blue">EVIDENCE-GROUNDED SIMULATION</Badge>
          </div>

          <form onSubmit={handleEvaluate} className="space-y-3">
            {requirements.length > 0 && (
              <div className="space-y-2">
                <label
                  htmlFor="baseline-req-select"
                  className="block text-xs font-semibold text-[#172443]"
                >
                  Target Baseline Requirement (optional — choose one to compare Original vs. Modified)
                </label>
                <select
                  id="baseline-req-select"
                  value={targetReqCode}
                  onChange={(e) => setTargetReqCode(e.target.value)}
                  className="w-full rounded-xl border border-[#C4C5D8] bg-white px-3.5 py-2.5 text-sm text-[#172443] focus:border-[#315EF5] focus:outline-none"
                >
                  <option value="">Entire Project Scope (New Feature or Global Change)</option>
                  {requirements.map((req) => (
                    <option key={req.id} value={req.code}>
                      {req.code}: {req.title} [{req.classification}]
                    </option>
                  ))}
                </select>

                {selectedBaselineReq && (
                  <div className="rounded-xl bg-[#F7F8FA] border border-[#E2E6F0] p-3 text-xs space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-[#315EF5]">
                        {selectedBaselineReq.code} Baseline
                      </span>
                      <Badge
                        variant={
                          selectedBaselineReq.classification === "confirmed"
                            ? "mint"
                            : selectedBaselineReq.classification === "contradictory"
                              ? "coral"
                              : "amber"
                        }
                      >
                        {selectedBaselineReq.classification}
                      </Badge>
                    </div>
                    <p className="text-[#20283A]">{selectedBaselineReq.description}</p>
                    {selectedBaselineReq.evidence?.[0]?.quote && (
                      <p className="text-[#798398] italic">
                        Source quote: &ldquo;{selectedBaselineReq.evidence[0].quote}&rdquo;
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5">
              <Input
                value={proposal}
                onChange={(e) => setProposal(e.target.value)}
                placeholder="Describe a scope change, modification, or removal (e.g., Add SSO login, Remove CSV export, Support 2FA)..."
              />
              <Button
                type="submit"
                disabled={loading || proposal.trim().length < 3}
                className="shrink-0 bg-[#315EF5] hover:bg-[#244CE0] text-white"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                {loading ? "Analyzing Ground Truth..." : "Run What-If Analysis"}
              </Button>
            </div>
          </form>

          {dynamicScenarios.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono text-[#798398]">Project scenarios:</span>
              {dynamicScenarios.map((sc) => (
                <button
                  key={sc.label}
                  type="button"
                  onClick={() => {
                    setProposal(sc.text);
                    if (sc.targetCode) setTargetReqCode(sc.targetCode);
                  }}
                  className="text-xs px-2.5 py-1 rounded-lg border border-[#E2E6F0] bg-[#F7F8FA] text-[#172443] hover:border-[#315EF5] hover:bg-[#EAF0FF] transition-colors"
                >
                  {sc.label}
                </button>
              ))}
            </div>
          )}
        </Card>

        {errorMsg && (
          <Card className="p-4 border-[#E45D68] bg-[#FFEDEC] flex items-start gap-2.5 text-sm text-[#AA3240]">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">What-If Simulation Error</p>
              <p className="text-xs text-[#680018] mt-0.5">{errorMsg}</p>
            </div>
          </Card>
        )}

        {result && (
          <div className="space-y-5">
            {/* Verification & Classification Banner */}
            <Card className="p-5 bg-white border-[#E2E6F0] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={changeMeta.variant}>{changeMeta.label}</Badge>
                  {result.target_requirement_code && (
                    <Badge variant="blue">Baseline: {result.target_requirement_code}</Badge>
                  )}
                </div>
                {result.grounding_verification && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#006C4C] bg-[#E6F7F1] px-2.5 py-1 rounded-full">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#20A779]" />
                    Verified vs. {result.grounding_verification.analyzed_requirements_count} reqs ·
                    Math-locked ({result.grounding_verification.breakdown_sum_days} days)
                  </span>
                )}
              </div>
              <p className="text-sm text-[#20283A] leading-relaxed">{result.scope_delta}</p>
            </Card>

            {/* Contradictions / Conflicts Alert */}
            {result.contradictions_or_conflicts && result.contradictions_or_conflicts.length > 0 && (
              <Card className="p-5 border-[#E45D68] bg-[#FFEDEC] space-y-2">
                <h3 className="font-heading font-bold text-sm text-[#AA3240] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  Conflicts Detected With Existing Project Requirements
                </h3>
                <ul className="list-disc pl-5 text-xs sm:text-sm text-[#680018] space-y-1">
                  {result.contradictions_or_conflicts.map((conflict, idx) => (
                    <li key={idx}>{conflict}</li>
                  ))}
                </ul>
              </Card>
            )}

            {/* 4 Key Impact KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="p-5 space-y-1 bg-white border-[#E2E6F0]">
                <span className="text-[11px] font-mono text-[#798398]">EFFORT DELTA</span>
                <p className="font-heading font-bold text-lg text-[#172443]">
                  {result.effort_estimate?.engineering_days_range}
                </p>
                <p className="text-xs text-[#555F72]">
                  {result.effort_estimate?.delta_story_points}
                </p>
              </Card>
              <Card className="p-5 space-y-1 bg-white border-[#E2E6F0]">
                <span className="text-[11px] font-mono text-[#798398]">COMPLEXITY &amp; CONFIDENCE</span>
                <p className="font-heading font-bold text-lg text-[#315EF5]">
                  {result.complexity_shift}
                </p>
                <p className="text-xs text-[#555F72]">
                  Confidence: <strong>{result.effort_estimate?.confidence_level || "Medium"}</strong> —{" "}
                  {result.effort_estimate?.confidence_note}
                </p>
              </Card>
              <Card className="p-5 space-y-1 bg-white border-[#E2E6F0]">
                <span className="text-[11px] font-mono text-[#798398]">TIMELINE IMPACT</span>
                <p className="font-heading font-bold text-sm text-[#172443] mt-1">
                  {result.timeline_impact}
                </p>
              </Card>
              <Card className="p-5 space-y-1 bg-white border-[#E2E6F0]">
                <span className="text-[11px] font-mono text-[#798398]">READINESS &amp; RISK SHIFT</span>
                {result.completeness_impact ? (
                  <>
                    <p className="font-heading font-bold text-lg text-[#172443]">
                      {result.completeness_impact.current_score}% &rarr;{" "}
                      {result.completeness_impact.projected_score}%{" "}
                      <span className="text-xs font-mono text-[#315EF5]">
                        ({result.completeness_impact.estimated_delta})
                      </span>
                    </p>
                    <p className="text-xs text-[#555F72]">
                      Risk: {result.risk_and_cost_impact?.baseline_risk_level || "Medium"} &rarr;{" "}
                      <strong>{result.risk_and_cost_impact?.projected_risk_level || "Medium"}</strong>
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-[#555F72]">Evaluated against current brief</p>
                )}
              </Card>
            </div>

            {/* Verified Affected Requirements */}
            {result.affected_requirements && result.affected_requirements.length > 0 && (
              <Card className="p-6 space-y-4 bg-white border-[#E2E6F0]">
                <h3 className="font-heading font-bold text-base text-[#172443] flex items-center gap-2">
                  <GitCompare className="w-4 h-4 text-[#315EF5]" />
                  Affected Existing Requirements ({result.affected_requirements.length})
                </h3>
                <div className="space-y-3">
                  {result.affected_requirements.map((item) => (
                    <div
                      key={item.code}
                      className="rounded-xl border border-[#E2E6F0] bg-[#F7F8FA] p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#315EF5]">
                            {item.code}
                          </span>
                          <span className="font-heading font-semibold text-sm text-[#172443]">
                            {item.title}
                          </span>
                        </div>
                        <Badge
                          variant={
                            item.impact_type === "conflict"
                              ? "coral"
                              : item.impact_type === "already_covered"
                                ? "mint"
                                : item.impact_type === "modified"
                                  ? "blue"
                                  : "amber"
                          }
                        >
                          {item.impact_type.replace("_", " ").toUpperCase()}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div className="bg-white rounded-lg border border-[#E2E6F0] p-2.5">
                          <span className="font-mono text-[10px] text-[#798398] uppercase">
                            Current Project Requirement
                          </span>
                          <p className="text-[#20283A] mt-1">{item.current_state}</p>
                        </div>
                        <div className="bg-white rounded-lg border border-[#E2E6F0] p-2.5">
                          <span className="font-mono text-[10px] text-[#315EF5] uppercase">
                            Under Proposed Change
                          </span>
                          <p className="text-[#20283A] mt-1">{item.proposed_state}</p>
                        </div>
                      </div>
                      {item.evidence_quote && (
                        <p className="text-[11px] text-[#555F72] italic">
                          Verified source quote: &ldquo;{item.evidence_quote}&rdquo;
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* Itemized Engineering Breakdown */}
            {result.effort_breakdown && result.effort_breakdown.length > 0 && (
              <Card className="p-6 space-y-4 bg-white border-[#E2E6F0]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-heading font-bold text-base text-[#172443]">
                    Itemized Engineering Effort Breakdown
                  </h3>
                  <span className="font-mono text-xs text-[#006C4C] bg-[#E6F7F1] px-2.5 py-1 rounded-full">
                    Verified Sum: {result.effort_estimate?.engineering_days_range}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#E2E6F0] text-xs font-mono text-[#798398]">
                        <th className="py-2 pr-4">Area</th>
                        <th className="py-2 pr-4">Task</th>
                        <th className="py-2 pr-4">Days</th>
                        <th className="py-2 pr-4">Points</th>
                        <th className="py-2">Rationale</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E6F0]">
                      {result.effort_breakdown.map((row, idx) => (
                        <tr key={idx}>
                          <td className="py-3 pr-4 font-semibold text-[#172443] whitespace-nowrap">
                            {row.area}
                          </td>
                          <td className="py-3 pr-4 text-[#20283A]">{row.task}</td>
                          <td className="py-3 pr-4 font-mono text-xs text-[#315EF5] whitespace-nowrap">
                            {row.min_days === row.max_days
                              ? `${row.min_days}d`
                              : `${row.min_days}-${row.max_days}d`}
                          </td>
                          <td className="py-3 pr-4 font-mono text-xs text-[#172443] whitespace-nowrap">
                            {row.story_points}
                          </td>
                          <td className="py-3 text-xs text-[#555F72]">{row.rationale}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {/* Side-by-Side Comparison */}
            <Card className="p-6 space-y-4 bg-white border-[#E2E6F0]">
              <h3 className="font-heading font-bold text-base text-[#172443] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#315EF5]" /> Original vs. Proposed Comparison
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#E2E6F0] text-xs font-mono text-[#798398]">
                      <th className="py-2 pr-4">Dimension</th>
                      <th className="py-2 pr-4">Original Project State</th>
                      <th className="py-2">With Proposed Change</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E6F0]">
                    {(result.side_by_side_comparison || []).map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-3 pr-4 font-semibold text-[#172443]">{row.dimension}</td>
                        <td className="py-3 pr-4 text-[#555F72]">{row.original}</td>
                        <td className="py-3 text-[#20283A]">{row.proposed}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            {/* Risk & Cost + Testing & Dependencies + Assumptions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="p-5 space-y-3 bg-white border-[#E2E6F0]">
                <h4 className="font-heading font-bold text-sm text-[#172443]">
                  Cost &amp; Risk Implications
                </h4>
                {result.completeness_impact?.explanation && (
                  <p className="text-xs text-[#555F72] bg-[#F7F8FA] p-2.5 rounded-lg border border-[#E2E6F0]">
                    <strong>Readiness Impact:</strong> {result.completeness_impact.explanation}
                  </p>
                )}
                <ul className="list-disc pl-5 text-xs text-[#555F72] space-y-1">
                  {[
                    ...(result.risk_and_cost_impact?.new_or_amplified_risks || []),
                    ...(result.risk_and_cost_impact?.cost_drivers || []),
                  ].map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </Card>

              <Card className="p-5 space-y-3 bg-white border-[#E2E6F0]">
                <h4 className="font-heading font-bold text-sm text-[#172443]">
                  Testing &amp; Dependency Impact
                </h4>
                <ul className="list-disc pl-5 text-xs text-[#555F72] space-y-1">
                  {[
                    ...(result.testing_impact || []),
                    ...(result.new_or_affected_dependencies || []),
                  ].map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              </Card>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="p-5 space-y-2 bg-white border-[#E2E6F0]">
                <h4 className="font-heading font-bold text-sm text-[#172443]">
                  Transparent Assumptions
                </h4>
                <ul className="list-disc pl-5 text-xs text-[#555F72] space-y-1">
                  {(result.transparent_assumptions || []).map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              </Card>

              <Card className="p-5 space-y-3 bg-white border-[#E2E6F0]">
                <h4 className="font-heading font-bold text-sm text-[#172443]">
                  Client Questions Needed Before Approving
                </h4>
                {result.recommended_client_questions &&
                result.recommended_client_questions.length > 0 ? (
                  <div className="space-y-2">
                    {result.recommended_client_questions.map((qText, i) => (
                      <div
                        key={i}
                        className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-[#F7F8FA] border border-[#E2E6F0]"
                      >
                        <p className="text-xs text-[#20283A]">{qText}</p>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={Boolean(addedQuestions[i]) || addingIdx === i}
                          onClick={() => handleAddQuestion(i, qText)}
                          className="shrink-0 text-[11px]"
                        >
                          {addedQuestions[i] ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#20A779]" />
                              Added
                            </>
                          ) : (
                            <>
                              <PlusCircle className="w-3.5 h-3.5 text-[#315EF5]" />
                              {addingIdx === i ? "Adding..." : "Add Question"}
                            </>
                          )}
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#555F72]">
                    No additional unanswered client questions needed for this change.
                  </p>
                )}
              </Card>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
