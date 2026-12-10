"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { FloatingAssistant } from "@/components/chat/FloatingAssistant";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { useBriefStore } from "@/store/useBriefStore";

export default function AssistantPage() {
  const { activeProjectId, setActiveProjectId } = useBriefStore();
  const { data } = useQuery({
    queryKey: ["projects"],
    queryFn: api.listProjects,
  });

  const projects = data?.projects || [];

  return (
    <AppShell
      title="BriefReady Assistant"
      subtitle="Project-aware Gemini AI copilot for requirement clarity, risks & brief edits"
      actions={
        projects.length > 0 ? (
          <select
            value={activeProjectId || projects[0].id}
            onChange={(e) => setActiveProjectId(e.target.value)}
            aria-label="Select project context"
            className="h-9 rounded-xl border border-border bg-surface px-3 text-xs text-ink"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                Context: {p.name}
              </option>
            ))}
          </select>
        ) : null
      }
    >
      <div className="max-w-4xl mx-auto">
        <Card className="border-none shadow-none bg-transparent">
          <FloatingAssistant embedded />
        </Card>
      </div>
    </AppShell>
  );
}
