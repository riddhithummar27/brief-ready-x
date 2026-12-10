"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Loader2, Sparkles, Zap } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { api } from "@/lib/api";

interface ImpactResult {
  proposed_change: string;
  scope_delta: string;
  effort_estimate: {
    delta_story_points: string;
    engineering_days_range: string;
    confidence_note: string;
  };
  complexity_shift: string;
  testing_impact: string[];
  new_or_affected_dependencies: string[];
  timeline_impact: string;
  side_by_side_comparison: { dimension: string; original: string; proposed: string }[];
  transparent_assumptions: string[];
  recommended_client_questions: string[];
}

export default function ImpactPreviewPage({ params }: { params: { id: string } }) {
  const [proposal, setProposal] = useState("What if guest checkout is added?");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ImpactResult | null>(null);

  const { data } = useQuery({
    queryKey: ["project", params.id],
    queryFn: () => api.getProject(params.id),
  });

  const handleEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proposal.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = (await api.previewImpact(params.id, proposal.trim())) as unknown as ImpactResult;
      setResult(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Impact evaluation failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell
      projectId={params.id}
      projectName={data?.project.name}
      title="Impact Preview"
      subtitle="Simulate proposed requirement changes with transparent estimation heuristics"
    >
      <div className="max-w-5xl mx-auto space-y-6">
        <Card className="p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-heading font-bold text-base text-ink">
                Simulate Scope Change
              </h2>
              <p className="text-xs text-ink-secondary">
                AI effort deltas are transparent planning heuristics, never guaranteed fixed quotes.
              </p>
            </div>
            <Badge variant="amber">HEURISTIC SIMULATION</Badge>
          </div>

          <form onSubmit={handleEvaluate} className="flex flex-col sm:flex-row gap-2.5">
            <Input
              value={proposal}
              onChange={(e) => setProposal(e.target.value)}
              placeholder="e.g., What if guest checkout is added? or What if we add multi-currency?"
            />
            <Button type="submit" disabled={loading} className="shrink-0">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
              {loading ? "Evaluating..." : "Preview Impact"}
            </Button>
          </form>

          <div className="flex flex-wrap gap-2">
            {[
              "What if guest checkout is added?",
              "Add multi-vendor marketplace support",
              "Require SSO & SOC2 audit logging",
            ].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setProposal(q)}
                className="text-xs px-2.5 py-1 rounded-lg border border-border bg-background hover:border-[#4169E1]"
              >
                {q}
              </button>
            ))}
          </div>
        </Card>

        {errorMsg && (
          <Card className="p-4 border-[#E87979] bg-[#E87979]/10 flex items-start gap-2.5 text-sm text-[#C94848]">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Live AI Simulation Unavailable</p>
              <p className="text-xs text-ink mt-0.5">{errorMsg}</p>
            </div>
          </Card>
        )}

        {result && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="p-5 space-y-1">
                <span className="text-[11px] font-mono text-ink-secondary">EFFORT DELTA</span>
                <p className="font-heading font-bold text-lg text-ink">
                  {result.effort_estimate?.engineering_days_range}
                </p>
                <p className="text-xs text-ink-secondary">
                  {result.effort_estimate?.delta_story_points}
                </p>
              </Card>
              <Card className="p-5 space-y-1">
                <span className="text-[11px] font-mono text-ink-secondary">COMPLEXITY SHIFT</span>
                <p className="font-heading font-bold text-lg text-[#4169E1]">
                  {result.complexity_shift}
                </p>
                <p className="text-xs text-ink-secondary">
                  {result.effort_estimate?.confidence_note}
                </p>
              </Card>
              <Card className="p-5 space-y-1">
                <span className="text-[11px] font-mono text-ink-secondary">TIMELINE IMPACT</span>
                <p className="font-heading font-bold text-sm text-ink mt-1">
                  {result.timeline_impact}
                </p>
              </Card>
            </div>

            <Card className="p-6 space-y-4">
              <h3 className="font-heading font-bold text-base text-ink flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#4169E1]" /> Original vs. Proposed Comparison
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs font-mono text-ink-secondary">
                      <th className="py-2 pr-4">Dimension</th>
                      <th className="py-2 pr-4">Original Scope</th>
                      <th className="py-2">Proposed Scope</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {(result.side_by_side_comparison || []).map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-3 pr-4 font-semibold text-ink">{row.dimension}</td>
                        <td className="py-3 pr-4 text-ink-secondary">{row.original}</td>
                        <td className="py-3 text-ink">{row.proposed}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="p-5 space-y-2">
                <h4 className="font-heading font-bold text-sm text-ink">Transparent Assumptions</h4>
                <ul className="list-disc pl-5 text-xs text-ink-secondary space-y-1">
                  {(result.transparent_assumptions || []).map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              </Card>
              <Card className="p-5 space-y-2">
                <h4 className="font-heading font-bold text-sm text-ink">
                  Testing &amp; Dependency Impact
                </h4>
                <ul className="list-disc pl-5 text-xs text-ink-secondary space-y-1">
                  {[...(result.testing_impact || []), ...(result.new_or_affected_dependencies || [])].map(
                    (t, i) => (
                      <li key={i}>{t}</li>
                    )
                  )}
                </ul>
              </Card>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
