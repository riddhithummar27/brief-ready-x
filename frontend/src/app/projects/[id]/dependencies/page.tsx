"use client";

import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Background,
  Controls,
  Edge,
  MarkerType,
  MiniMap,
  Node,
  ReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { GitBranch } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Card } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import type { DependencyRecord } from "@/types/brief";

export default function DependencyIntelligencePage({ params }: { params: { id: string } }) {
  const [originFilter, setOriginFilter] = useState<"all" | "explicit" | "ai_inferred">("all");
  const [selectedNode, setSelectedNode] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["project", params.id],
    queryFn: () => api.getProject(params.id),
  });

  const deps: DependencyRecord[] = useMemo(
    () =>
      (data?.dependencies || []).filter((d) =>
        originFilter === "all" ? true : d.origin === originFilter
      ),
    [data, originFilter]
  );

  const { nodes, edges } = useMemo(() => {
    const names = Array.from(new Set(deps.flatMap((d) => [d.source_node, d.target_node])));
    // Topological level estimation for clean vertical/horizontal layout
    const inDegree: Record<string, number> = {};
    names.forEach((n) => (inDegree[n] = 0));
    deps.forEach((d) => {
      inDegree[d.target_node] = (inDegree[d.target_node] || 0) + 1;
    });

    const levels: Record<string, number> = {};
    names.forEach((n) => (levels[n] = 0));
    for (let iter = 0; iter < names.length; iter++) {
      deps.forEach((d) => {
        levels[d.target_node] = Math.max(levels[d.target_node], (levels[d.source_node] || 0) + 1);
      });
    }

    const rowCounts: Record<number, number> = {};
    const builtNodes: Node[] = names.map((name) => {
      const lvl = levels[name] || 0;
      const col = rowCounts[lvl] || 0;
      rowCounts[lvl] = col + 1;
      const hasBlocker = deps.some((d) => (d.source_node === name || d.target_node === name) && d.is_blocker);
      return {
        id: name,
        position: { x: 60 + col * 270, y: 40 + lvl * 135 },
        data: { label: name },
        style: {
          background: selectedNode === name ? "#4169E1" : "#FFFFFF",
          color: selectedNode === name ? "#FFFFFF" : "#111B35",
          border: hasBlocker ? "2px solid #E87979" : "1.5px solid #4169E1",
          borderRadius: "14px",
          padding: "10px 16px",
          fontWeight: 600,
          fontSize: "12px",
          boxShadow: "0 8px 20px -8px rgba(17, 27, 53, 0.16)",
        },
      };
    });

    const builtEdges: Edge[] = deps.map((d, idx) => ({
      id: d.id || `edge-${idx}`,
      source: d.source_node,
      target: d.target_node,
      label: d.is_blocker ? "BLOCKER" : d.dependency_type,
      animated: d.is_blocker,
      style: {
        stroke: d.is_blocker ? "#E87979" : d.origin === "explicit" ? "#27B889" : "#4169E1",
        strokeWidth: 2,
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: d.is_blocker ? "#E87979" : d.origin === "explicit" ? "#27B889" : "#4169E1",
      },
    }));

    return { nodes: builtNodes, edges: builtEdges };
  }, [deps, selectedNode]);

  const relatedDeps = selectedNode
    ? deps.filter((d) => d.source_node === selectedNode || d.target_node === selectedNode)
    : deps;

  return (
    <AppShell
      projectId={params.id}
      projectName={data?.project.name}
      title="Dependency Intelligence"
      subtitle="Interactive React Flow dependency graph distinguishing explicit vs AI-inferred links"
    >
      <div className="space-y-4">
        <Card className="p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "all", label: "All Dependencies" },
                { id: "explicit", label: "Explicitly Stated" },
                { id: "ai_inferred", label: "AI-Inferred" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setOriginFilter(f.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition ${
                  originFilter === f.id
                    ? "bg-[#111B35] text-white dark:bg-[#4169E1]"
                    : "text-ink-secondary hover:bg-background"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3 text-[11px] font-mono text-ink-secondary">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#27B889]" /> Explicit
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#4169E1]" /> AI-Inferred
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#E87979]" /> Blocker
            </span>
          </div>
        </Card>

        {isLoading ? (
          <Card className="p-8 text-center text-sm text-ink-secondary">
            Loading dependency graph...
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-8 h-[480px] overflow-hidden">
              <ReactFlow
                nodes={nodes}
                edges={edges}
                fitView
                onNodeClick={(_, node) =>
                  setSelectedNode((prev) => (prev === node.id ? null : node.id))
                }
              >
                <Background gap={18} size={1} />
                <Controls />
                <MiniMap />
              </ReactFlow>
            </Card>

            <Card className="lg:col-span-4 p-5 space-y-3 max-h-[480px] overflow-y-auto">
              <div className="flex items-center justify-between">
                <h2 className="font-heading font-bold text-sm text-ink flex items-center gap-2">
                  <GitBranch className="w-4 h-4 text-[#4169E1]" />
                  {selectedNode ? `Node: ${selectedNode}` : "All Relationships"}
                </h2>
                {selectedNode && (
                  <button
                    type="button"
                    onClick={() => setSelectedNode(null)}
                    className="text-xs text-[#4169E1] hover:underline"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                {relatedDeps.map((d, idx) => (
                  <div
                    key={d.id || idx}
                    className="rounded-xl border border-border bg-background/60 p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-ink">
                        {d.source_node} &rarr; {d.target_node}
                      </span>
                      {d.is_blocker && <Badge variant="coral">BLOCKER</Badge>}
                    </div>
                    <div className="flex gap-1.5">
                      <Badge variant={d.origin === "explicit" ? "mint" : "blue"}>
                        {d.origin.replace(/_/g, " ").toUpperCase()}
                      </Badge>
                      <Badge variant="neutral">{d.dependency_type.toUpperCase()}</Badge>
                    </div>
                    <p className="text-xs text-ink-secondary">{d.explanation}</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}
