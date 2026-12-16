"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { GitCompare } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Card } from "@/components/ui/primitives";
import { api } from "@/lib/api";

export default function VersionComparePage({ params }: { params: { id: string } }) {
  const { data, isLoading } = useQuery({
    queryKey: ["project", params.id],
    queryFn: () => api.getProject(params.id),
  });

  const versions = useMemo(() => data?.versions || [], [data?.versions]);
  const [baseId, setBaseId] = useState<string>("");
  const [targetId, setTargetId] = useState<string>("");

  useEffect(() => {
    if (versions.length >= 2) {
      setBaseId(versions[versions.length - 1].id);
      setTargetId(versions[0].id);
    } else if (versions.length === 1) {
      setBaseId(versions[0].id);
      setTargetId(versions[0].id);
    }
  }, [versions]);

  const { data: diff, isLoading: isDiffLoading } = useQuery({
    queryKey: ["version-diff", params.id, baseId, targetId],
    queryFn: () => api.compareVersions(params.id, baseId, targetId),
    enabled: Boolean(baseId && targetId),
  });
  const added = diff?.added || [];
  const removed = diff?.removed || [];
  const modified = diff?.changed || [];

  return (
    <AppShell
      projectId={params.id}
      projectName={data?.project.name}
      title="Version Comparison"
      subtitle="Diff added, removed, modified requirements and resolved decisions between snapshots"
    >
      {isLoading ? (
        <Card className="p-8 text-center text-sm text-ink-secondary">Loading version diff...</Card>
      ) : versions.length === 0 ? (
        <Card className="p-8 text-center text-sm text-ink-secondary">No versions saved yet.</Card>
      ) : (
        <div className="max-w-5xl mx-auto space-y-5">
          <Card className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-mono uppercase text-ink-secondary mb-1.5">
                Baseline Version
              </label>
              <select
                value={baseId}
                onChange={(e) => setBaseId(e.target.value)}
                className="w-full h-10 rounded-xl border border-border bg-surface px-3 text-sm text-ink"
              >
                {versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    v{v.version_number} — {v.change_summary}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-mono uppercase text-ink-secondary mb-1.5">
                Comparison Version
              </label>
              <select
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full h-10 rounded-xl border border-border bg-surface px-3 text-sm text-ink"
              >
                {versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    v{v.version_number} — {v.change_summary}
                  </option>
                ))}
              </select>
            </div>
          </Card>

          <Card className="p-4 border-[#315EF5]/25 bg-[#EAF0FF]/50">
            <p className="text-xs font-semibold text-[#172443]">Scope change summary</p>
            <p className="text-sm text-[#555F72] mt-1">{isDiffLoading ? "Comparing saved versions…" : diff?.scope_summary || "Choose versions to compare."}</p>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="p-5 space-y-2">
              <Badge variant="mint">ADDED ({added.length})</Badge>
              {added.length === 0 ? (
                <p className="text-xs text-ink-secondary">No added requirements.</p>
              ) : (
                added.map((r) => (
                  <div key={r.code} className="text-xs text-ink border-b border-border pb-1.5">
                    <strong>{r.code}</strong>: {r.title}
                  </div>
                ))
              )}
            </Card>

            <Card className="p-5 space-y-2">
              <Badge variant="coral">REMOVED ({removed.length})</Badge>
              {removed.length === 0 ? (
                <p className="text-xs text-ink-secondary">No removed requirements.</p>
              ) : (
                removed.map((r) => (
                  <div key={r.code} className="text-xs text-ink border-b border-border pb-1.5">
                    <strong>{r.code}</strong>: {r.title}
                  </div>
                ))
              )}
            </Card>

            <Card className="p-5 space-y-2">
              <Badge variant="amber">MODIFIED / RESOLVED ({modified.length})</Badge>
              {modified.length === 0 ? (
                <p className="text-xs text-ink-secondary">No modified requirements.</p>
              ) : (
                modified.map((r) => {
                  return (
                    <div key={r.code} className="text-xs text-ink border-b border-border pb-1.5">
                      <strong>{r.code}</strong>: {r.title}
                      {Object.entries(r.changes).map(([field, values]) => <div key={field} className="text-[11px] font-mono text-ink-secondary">{field}: {String(values.before ?? "—")} → {String(values.after ?? "—")}</div>)}
                    </div>
                  );
                })
              )}
            </Card>
          </div>

          <Card className="p-5 space-y-3">
            <h3 className="font-heading font-bold text-sm text-ink flex items-center gap-2">
              <GitCompare className="w-4 h-4 text-[#4169E1]" /> Brief Section Comparison
            </h3>
            {(diff?.section_changes || []).length === 0 ? <p className="text-xs text-ink-secondary">No brief section changes.</p> : (diff?.section_changes || []).map((sec) => {
              return (
                <div
                  key={sec.id}
                  className="rounded-xl border border-border bg-background/60 p-3 flex items-center justify-between"
                >
                  <span className="text-xs font-semibold text-ink">{sec.title}</span>
                  <Badge variant={sec.change === "removed" ? "coral" : sec.change === "added" ? "mint" : "amber"}>{sec.change.toUpperCase()}</Badge>
                </div>
              );
            })}
          </Card>
        </div>
      )}
    </AppShell>
  );
}
