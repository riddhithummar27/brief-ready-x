"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckSquare, Plus, Square } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Button, Card, Input, PriorityBadge } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { useBriefStore } from "@/store/useBriefStore";
import type { DeliverableCategory, PriorityLevel } from "@/types/brief";

const CATEGORIES: DeliverableCategory[] = [
  "Frontend",
  "Backend",
  "Database",
  "Integrations",
  "Security",
  "Testing",
  "Deployment",
  "Documentation",
];

export default function DeliverablesPage({ params }: { params: { id: string } }) {
  const queryClient = useQueryClient();
  const { pushToast } = useBriefStore();
  const [catFilter, setCatFilter] = useState<string>("all");
  const [originFilter, setOriginFilter] = useState<string>("all");
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "Frontend" as DeliverableCategory,
    priority: "medium" as PriorityLevel,
  });

  const { data, isLoading } = useQuery({
    queryKey: ["project", params.id],
    queryFn: () => api.getProject(params.id),
  });

  const deliverables = (data?.deliverables || [])
    .filter((d) => (catFilter === "all" ? true : d.category === catFilter))
    .filter((d) => (originFilter === "all" ? true : d.source_origin === originFilter));

  const completedCount = (data?.deliverables || []).filter((d) => d.completed).length;
  const totalCount = data?.deliverables?.length || 0;

  const toggleDeliverable = async (id: string, completed: boolean) => {
    try {
      await api.updateDeliverable(id, { completed: !completed });
      await queryClient.invalidateQueries({ queryKey: ["project", params.id] });
    } catch (err) {
      pushToast({
        title: "Failed to update deliverable",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createDeliverable(params.id, form);
      await queryClient.invalidateQueries({ queryKey: ["project", params.id] });
      setForm({ title: "", description: "", category: "Frontend", priority: "medium" });
      setShowAdd(false);
      pushToast({ title: "Deliverable added", variant: "success" });
    } catch (err) {
      pushToast({
        title: "Failed to add deliverable",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    }
  };

  return (
    <AppShell
      projectId={params.id}
      projectName={data?.project.name}
      title="Deliverables Checklist"
      subtitle={`${completedCount} of ${totalCount} deliverables completed • Explicitly requested vs AI-suggested`}
      actions={
        <Button size="sm" onClick={() => setShowAdd(!showAdd)}>
          <Plus className="w-3.5 h-3.5" /> Add Deliverable
        </Button>
      }
    >
      <div className="space-y-5 max-w-5xl mx-auto">
        {showAdd && (
          <Card className="p-5 space-y-3 border-[#4169E1]/40">
            <h3 className="font-heading font-bold text-sm text-ink">New Deliverable</h3>
            <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                required
                placeholder="Deliverable title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as DeliverableCategory })}
                className="h-10 rounded-xl border border-border bg-surface px-3 text-sm text-ink"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <Input
                placeholder="Description"
                className="sm:col-span-2"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
              <div className="sm:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setShowAdd(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm">
                  Save Deliverable
                </Button>
              </div>
            </form>
          </Card>
        )}

        <Card className="p-3 flex flex-wrap gap-2 items-center">
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="h-9 rounded-xl border border-border bg-surface px-3 text-xs text-ink"
          >
            <option value="all">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={originFilter}
            onChange={(e) => setOriginFilter(e.target.value)}
            className="h-9 rounded-xl border border-border bg-surface px-3 text-xs text-ink"
          >
            <option value="all">All Origins</option>
            <option value="explicitly_requested">Explicitly Requested</option>
            <option value="ai_suggested">AI Suggested</option>
            <option value="user_added">User Added</option>
          </select>
        </Card>

        {isLoading ? (
          <Card className="p-8 text-center text-sm text-ink-secondary">Loading deliverables...</Card>
        ) : (
          <div className="space-y-2.5">
            {deliverables.map((d) => (
              <Card
                key={d.id}
                className="p-4 flex items-start justify-between gap-4 hover:shadow-soft transition"
              >
                <button
                  type="button"
                  onClick={() => toggleDeliverable(d.id, d.completed)}
                  className="flex items-start gap-3 text-left flex-1"
                >
                  {d.completed ? (
                    <CheckSquare className="w-5 h-5 text-[#27B889] shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-5 h-5 text-ink-secondary shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1">
                    <p
                      className={`font-heading font-semibold text-sm ${
                        d.completed ? "line-through text-ink-secondary" : "text-ink"
                      }`}
                    >
                      {d.title}
                    </p>
                    <p className="text-xs text-ink-secondary">{d.description}</p>
                  </div>
                </button>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <Badge variant="blue">{d.category}</Badge>
                  <Badge variant={d.source_origin === "explicitly_requested" ? "mint" : "violet"}>
                    {d.source_origin.replace(/_/g, " ").toUpperCase()}
                  </Badge>
                  <PriorityBadge priority={d.priority} />
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
