"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldAlert } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Button, Card, PriorityBadge } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { useBriefStore } from "@/store/useBriefStore";

export default function RiskIntelligencePage({ params }: { params: { id: string } }) {
  const queryClient = useQueryClient();
  const { pushToast } = useBriefStore();
  const [filterOrigin, setFilterOrigin] = useState<"all" | "source" | "speculative">("all");

  const { data, isLoading } = useQuery({
    queryKey: ["project", params.id],
    queryFn: () => api.getProject(params.id),
  });

  const risks = (data?.risks || []).filter((r) => {
    if (filterOrigin === "source") return r.is_source_supported;
    if (filterOrigin === "speculative") return !r.is_source_supported;
    return true;
  });

  const toggleStatus = async (id: string, status: string) => {
    const next = status === "mitigated" ? "open" : "mitigated";
    try {
      await api.updateRisk(id, { status: next });
      await queryClient.invalidateQueries({ queryKey: ["project", params.id] });
      pushToast({ title: `Risk status updated to ${next}`, variant: "success" });
    } catch (err) {
      pushToast({
        title: "Failed to update risk",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    }
  };

  return (
    <AppShell
      projectId={params.id}
      projectName={data?.project.name}
      title="Risk Intelligence"
      subtitle="Source-supported project risks vs. AI-suggested preventive mitigations"
    >
      <div className="space-y-4 max-w-5xl mx-auto">
        <Card className="p-3 flex flex-wrap items-center gap-2">
          {(
            [
              { id: "all", label: "All Risks" },
              { id: "source", label: "Source-Supported Only" },
              { id: "speculative", label: "AI Preventive Suggestions" },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterOrigin(f.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition ${
                filterOrigin === f.id
                  ? "bg-[#111B35] text-white dark:bg-[#4169E1]"
                  : "text-ink-secondary hover:bg-background"
              }`}
            >
              {f.label}
            </button>
          ))}
        </Card>

        {isLoading ? (
          <Card className="p-8 text-center text-sm text-ink-secondary">Loading risks...</Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {risks.map((rk) => (
              <Card key={rk.id} className="p-5 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-heading font-bold text-base text-ink flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-[#E87979]" /> {rk.name}
                    </span>
                    <PriorityBadge priority={rk.severity} />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant={rk.is_source_supported ? "mint" : "violet"}>
                      {rk.is_source_supported ? "SOURCE-SUPPORTED" : "SPECULATIVE"}
                    </Badge>
                    {rk.related_requirement_code && (
                      <Badge variant="blue">{rk.related_requirement_code}</Badge>
                    )}
                  </div>
                  <p className="text-xs text-ink">
                    <strong>Reason:</strong> {rk.reason}
                  </p>
                  <p className="text-xs text-ink-secondary">
                    <strong>Impact:</strong> {rk.potential_impact}
                  </p>
                  <p className="text-xs text-[#4169E1]">
                    <strong>Action:</strong> {rk.recommended_action}
                  </p>
                </div>

                <div className="pt-2 border-t border-border flex items-center justify-between">
                  <span className="text-[11px] font-mono uppercase text-ink-secondary">
                    Status: {rk.status}
                  </span>
                  <Button
                    size="sm"
                    variant={rk.status === "mitigated" ? "mint" : "outline"}
                    onClick={() => toggleStatus(rk.id, rk.status)}
                  >
                    {rk.status === "mitigated" ? "Mitigated" : "Resolve Risk"}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
