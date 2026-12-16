"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, MessageSquareText } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Card } from "@/components/ui/primitives";
import { api } from "@/lib/api";

export default function DecisionHistoryPage({ params }: { params: { id: string } }) {
  const { data, isLoading } = useQuery({
    queryKey: ["project-decisions", params.id],
    queryFn: () => api.listProjectDecisions(params.id),
  });
  const decisions = data?.decisions || [];

  return (
    <AppShell projectId={params.id} title="Decision History" subtitle="Client answers and scope approvals, recorded with their source and time">
      <div className="mx-auto max-w-4xl space-y-4">
        {isLoading ? <Card className="p-8 text-center text-sm text-ink-secondary">Loading decisions…</Card> :
          decisions.length === 0 ? <Card className="p-8 text-center text-sm text-ink-secondary">No client decisions have been recorded for this project yet.</Card> :
            decisions.map((decision) => {
              const approved = decision.decision_type === "requirements_approved";
              return (
                <Card key={decision.id} className="p-5 flex gap-3">
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${approved ? "bg-[#E6F7F1] text-[#006C4C]" : "bg-[#EAF0FF] text-[#315EF5]"}`}>
                    {approved ? <CheckCircle2 className="h-4 w-4" /> : <MessageSquareText className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={approved ? "mint" : "blue"}>{approved ? "SCOPE APPROVAL" : "CLIENT ANSWER"}</Badge>
                      <time className="text-xs text-ink-secondary" dateTime={decision.created_at}>{new Date(decision.created_at).toLocaleString()}</time>
                    </div>
                    <h2 className="font-semibold text-sm text-ink">{decision.subject}</h2>
                    <p className="whitespace-pre-wrap break-words text-sm text-ink-secondary">{decision.decision_text}</p>
                    <p className="text-xs text-ink-secondary">Submitted by {decision.actor_name || decision.actor_email || "Client stakeholder"}{decision.actor_name && decision.actor_email ? ` · ${decision.actor_email}` : ""}</p>
                  </div>
                </Card>
              );
            })}
      </div>
    </AppShell>
  );
}
