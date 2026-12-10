"use client";

import React, { useEffect, useState } from "react";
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

  const versions = data?.versions || [];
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

  const baseVer = versions.find((v) => v.id === baseId);
  const targetVer = versions.find((v) => v.id === targetId);

  const baseReqs = new Map((baseVer?.requirements_snapshot || []).map((r) => [r.code, r]));
  const targetReqs = new Map((targetVer?.requirements_snapshot || []).map((r) => [r.code, r]));

  const added = Array.from(targetReqs.values()).filter((r) => !baseReqs.has(r.code));
  const removed = Array.from(baseReqs.values()).filter((r) => !targetReqs.has(r.code));
  const modified = Array.from(targetReqs.values()).filter((r) => {
    const prev = baseReqs.get(r.code);
    return (
      prev &&
      (prev.title !== r.title ||
        prev.description !== r.description ||
        prev.classification !== r.classification ||
        prev.status !== r.status)
    );
  });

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
                  const prev = baseReqs.get(r.code)!;
                  return (
                    <div key={r.code} className="text-xs text-ink border-b border-border pb-1.5">
                      <strong>{r.code}</strong>: {r.title}
                      <div className="text-[11px] font-mono text-ink-secondary">
                        {prev.status} &rarr; {r.status} | {prev.classification} &rarr; {r.classification}
                      </div>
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
            {(targetVer?.brief_snapshot || []).map((sec) => {
              const oldSec = (baseVer?.brief_snapshot || []).find((s) => s.id === sec.id);
              const changed = !oldSec || oldSec.content !== sec.content;
              return (
                <div
                  key={sec.id}
                  className="rounded-xl border border-border bg-background/60 p-3 flex items-center justify-between"
                >
                  <span className="text-xs font-semibold text-ink">{sec.title}</span>
                  <Badge variant={changed ? "amber" : "neutral"}>
                    {changed ? "MODIFIED" : "UNCHANGED"}
                  </Badge>
                </div>
              );
            })}
          </Card>
        </div>
      )}
    </AppShell>
  );
}
