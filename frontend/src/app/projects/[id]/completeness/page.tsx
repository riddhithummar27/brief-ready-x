"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, CheckCircle2, Info } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Card } from "@/components/ui/primitives";
import { api } from "@/lib/api";

export default function CompletenessAnalyticsPage({ params }: { params: { id: string } }) {
  const { data, isLoading } = useQuery({
    queryKey: ["project", params.id],
    queryFn: () => api.getProject(params.id),
  });

  const breakdown = data?.project.completeness_breakdown;
  const categories = breakdown?.categories || [];

  return (
    <AppShell
      projectId={params.id}
      projectName={data?.project.name}
      title="Brief Completeness Analytics"
      subtitle="Transparent rule-based readiness scoring across 6 engineering dimensions"
    >
      {isLoading ? (
        <Card className="p-8 text-center text-sm text-ink-secondary">Loading analytics...</Card>
      ) : (
        <div className="space-y-6 max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-4 p-6 flex flex-col justify-between space-y-4">
              <div>
                <Badge variant="blue">EXPLAINABLE SCORING</Badge>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="font-heading font-extrabold text-5xl text-ink">
                    {data?.project.completeness_score ?? 0}
                  </span>
                  <span className="text-base font-mono text-ink-secondary">/ 100</span>
                </div>
                <p className="text-sm text-ink-secondary mt-3 leading-relaxed">
                  {data?.project.completeness_explanation}
                </p>
              </div>
              <div className="rounded-xl bg-background border border-border p-3 text-xs text-ink-secondary flex items-start gap-2">
                <Info className="w-4 h-4 text-[#4169E1] shrink-0 mt-0.5" />
                <span>
                  Scores measure specification clarity via deterministic rules—not a guarantee of
                  delivery success.
                </span>
              </div>
            </Card>

            <Card className="lg:col-span-8 p-6">
              <h2 className="font-heading font-bold text-base text-ink flex items-center gap-2 mb-4">
                <BarChart3 className="w-4 h-4 text-[#4169E1]" /> Category Readiness Breakdown
              </h2>
              <div className="h-[290px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categories} margin={{ top: 10, right: 20, left: 0, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                    <XAxis
                      dataKey="category"
                      tick={{ fontSize: 10, fill: "#77839A" }}
                      interval={0}
                      angle={-12}
                      textAnchor="end"
                      height={50}
                    />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#77839A" }} />
                    <Tooltip />
                    <Bar dataKey="score" fill="#4169E1" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {categories.map((c) => (
              <Card key={c.category} className="p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-heading font-bold text-sm text-ink">{c.category}</h3>
                  <span className="font-mono font-bold text-sm text-[#4169E1]">{c.score}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-background overflow-hidden">
                  <div
                    className="h-full bg-[#4169E1] rounded-full"
                    style={{ width: `${c.score}%` }}
                  />
                </div>
                <p className="text-xs text-ink-secondary">{c.details}</p>
                {c.missing_items.length > 0 && (
                  <div className="pt-1">
                    <p className="text-[10px] font-mono uppercase text-[#C94848] mb-1">
                      Open Items:
                    </p>
                    <ul className="list-disc pl-4 text-xs text-ink space-y-0.5">
                      {c.missing_items.map((m, i) => (
                        <li key={i}>{m}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </Card>
            ))}
          </div>

          <Card className="p-6 space-y-3">
            <h3 className="font-heading font-bold text-base text-ink">
              Recommended Next Actions
            </h3>
            <div className="space-y-2">
              {(breakdown?.recommended_next_actions || []).map((act, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2.5 rounded-xl bg-background border border-border px-3.5 py-2.5 text-sm text-ink"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#27B889] shrink-0" />
                  <span>{act}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
