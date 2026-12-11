"use client";

import React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { Radar as RadarIcon, ShieldAlert } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Button, Card, PriorityBadge } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { useBriefStore } from "@/store/useBriefStore";

export default function ScopeCreepRadarPage({ params }: { params: { id: string } }) {
  const queryClient = useQueryClient();
  const { pushToast } = useBriefStore();

  const { data, isLoading } = useQuery({
    queryKey: ["project", params.id],
    queryFn: () => api.getProject(params.id),
  });

  const risks = data?.risks || [];
  const reqs = data?.requirements || [];

  const sevScore = (sev: string) =>
    sev === "critical" ? 95 : sev === "high" ? 75 : sev === "medium" ? 50 : 25;

  const radarData = [
    {
      axis: "Ambiguity",
      score: Math.min(
        100,
        reqs.filter((r) => r.classification === "unclear").length * 22 +
          risks.filter((r) => r.category === "ambiguity").length * 25
      ),
    },
    {
      axis: "Missing Rules",
      score: Math.min(100, reqs.filter((r) => r.classification === "missing").length * 24),
    },
    {
      axis: "Contradictions",
      score: Math.min(100, reqs.filter((r) => r.classification === "contradictory").length * 45),
    },
    {
      axis: "Integrations",
      score: Math.min(
        100,
        Math.max(...risks.filter((r) => ["integration", "infrastructure"].includes(r.category)).map((r) => sevScore(r.severity)), 25)
      ),
    },
    {
      axis: "Scope & Budget",
      score: Math.min(
        100,
        Math.max(...risks.filter((r) => ["scope_expansion", "budget_feasibility", "security"].includes(r.category)).map((r) => sevScore(r.severity)), 30)
      ),
    },
    {
      axis: "Timeline Risk",
      score: Math.min(
        100,
        Math.max(...risks.filter((r) => r.category === "timeline").map((r) => sevScore(r.severity)), 25)
      ),
    },
  ];

  const handleMitigate = async (riskId: string, currentStatus: string) => {
    const next = currentStatus === "mitigated" ? "open" : "mitigated";
    try {
      await api.updateRisk(riskId, { status: next });
      await queryClient.invalidateQueries({ queryKey: ["project", params.id] });
      pushToast({ title: `Risk marked ${next}`, variant: "success" });
    } catch (err) {
      pushToast({
        title: "Update failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    }
  };

  return (
    <AppShell
      projectId={params.id}
      projectName={data?.project.name}
      title="Scope Creep Radar"
      subtitle="Visual risk intelligence for hidden functionality, unspecified integrations & unresolved decisions"
    >
      {isLoading ? (
        <Card className="p-8 text-center text-sm text-ink-secondary">Loading Scope Creep Radar...</Card>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-5 p-6">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-heading font-bold text-base text-ink flex items-center gap-2">
                  <RadarIcon className="w-4 h-4 text-[#E87979]" /> Scope Exposure Radar
                </h2>
                <Badge variant="coral">LIVE RISK SIGNAL</Badge>
              </div>
              <div className="h-[320px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart cx="50%" cy="50%" outerRadius="74%" data={radarData}>
                    <PolarGrid stroke="#CBD5E1" strokeOpacity={0.4} />
                    <PolarAngleAxis dataKey="axis" tick={{ fill: "#77839A", fontSize: 11 }} />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} />
                    <Radar
                      name="Exposure"
                      dataKey="score"
                      stroke="#E87979"
                      fill="#E87979"
                      fillOpacity={0.28}
                    />
                    <Tooltip />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="lg:col-span-7 p-6 space-y-4">
              <h2 className="font-heading font-bold text-base text-ink flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#E9AA45]" /> Risk Matrix ({risks.length})
              </h2>
              <div className="space-y-3">
                {risks.map((rk) => (
                  <div
                    key={rk.id}
                    className="rounded-xl border border-border bg-background/60 p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-heading font-bold text-sm text-ink">{rk.name}</span>
                        <PriorityBadge priority={rk.severity} />
                        <Badge variant={rk.is_source_supported ? "mint" : "violet"}>
                          {rk.is_source_supported ? "SOURCE-SUPPORTED" : "PREVENTIVE / INFERRED"}
                        </Badge>
                      </div>
                      <Button
                        size="sm"
                        variant={rk.status === "mitigated" ? "mint" : "outline"}
                        onClick={() => handleMitigate(rk.id, rk.status)}
                      >
                        {rk.status === "mitigated" ? "Mitigated" : "Mark Mitigated"}
                      </Button>
                    </div>
                    <p className="text-xs text-ink">
                      <strong>Reason:</strong> {rk.reason}
                    </p>
                    <p className="text-xs text-ink-secondary">
                      <strong>Potential Impact:</strong> {rk.potential_impact}
                    </p>
                    <p className="text-xs text-[#4169E1]">
                      <strong>Recommended Action:</strong> {rk.recommended_action}
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}
    </AppShell>
  );
}
