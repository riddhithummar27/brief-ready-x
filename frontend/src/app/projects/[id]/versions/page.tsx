"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { GitCompare, History, Plus, RotateCcw } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { useBriefStore } from "@/store/useBriefStore";

export default function VersionHistoryPage({ params }: { params: { id: string } }) {
  const queryClient = useQueryClient();
  const { pushToast } = useBriefStore();
  const [summary, setSummary] = useState("");
  const [creating, setCreating] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["project", params.id],
    queryFn: () => api.getProject(params.id),
  });

  const versions = data?.versions || [];

  const handleCreateSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await api.createVersion(params.id, summary.trim() || "Manual checkpoint");
      await queryClient.invalidateQueries({ queryKey: ["project", params.id] });
      setSummary("");
      pushToast({ title: "New version snapshot saved", variant: "success" });
    } catch (err) {
      pushToast({
        title: "Failed to save snapshot",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setCreating(false);
    }
  };

  const handleRestore = async (versionId: string, vNum: number) => {
    try {
      await api.restoreVersion(params.id, versionId);
      await queryClient.invalidateQueries({ queryKey: ["project", params.id] });
      pushToast({
        title: `Restored v${vNum}`,
        description: "Created a new snapshot preserving all prior history.",
        variant: "success",
      });
    } catch (err) {
      pushToast({
        title: "Restore failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    }
  };

  return (
    <AppShell
      projectId={params.id}
      projectName={data?.project.name}
      title="Version History"
      subtitle="Immutable brief snapshots—previous versions are never overwritten"
      actions={
        <Link href={`/projects/${params.id}/versions/compare`}>
          <Button size="sm" variant="outline">
            <GitCompare className="w-3.5 h-3.5" /> Compare Versions
          </Button>
        </Link>
      }
    >
      <div className="max-w-4xl mx-auto space-y-5">
        <Card className="p-5">
          <form onSubmit={handleCreateSnapshot} className="flex flex-col sm:flex-row gap-2.5">
            <Input
              placeholder="Checkpoint summary (e.g., After client sign-off on checkout)..."
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
            <Button type="submit" disabled={creating} className="shrink-0">
              <Plus className="w-4 h-4" /> Save Version Snapshot
            </Button>
          </form>
        </Card>

        {isLoading ? (
          <Card className="p-8 text-center text-sm text-ink-secondary">Loading versions...</Card>
        ) : (
          <div className="space-y-3">
            {versions.map((v, idx) => (
              <Card key={v.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-[#4169E1]" />
                    <span className="font-heading font-bold text-base text-ink">
                      Version {v.version_number}
                    </span>
                    {idx === 0 && <Badge variant="mint">LATEST</Badge>}
                  </div>
                  <p className="text-sm text-ink">{v.change_summary}</p>
                  <p className="text-xs font-mono text-ink-secondary">
                    {new Date(v.created_at).toLocaleString()} &bull;{" "}
                    {v.brief_snapshot?.length || 0} sections &bull;{" "}
                    {v.requirements_snapshot?.length || 0} requirements
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleRestore(v.id, v.version_number)}
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Restore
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
