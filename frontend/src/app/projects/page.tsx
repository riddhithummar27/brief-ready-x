"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  Check,
  Copy,
  FilePlus2,
  Pencil,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { useBriefStore } from "@/store/useBriefStore";

function riskVariant(risk?: string): "coral" | "amber" | "mint" {
  const v = (risk || "").toLowerCase();
  if (v === "high" || v === "critical") return "coral";
  if (v === "medium") return "amber";
  return "mint";
}

export default function AllProjectsPage() {
  const queryClient = useQueryClient();
  const { setActiveProjectId, pushToast } = useBriefStore();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "archived">("active");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["projects"],
    queryFn: api.listProjects,
  });

  const allProjects = data?.projects || [];
  const categories = Array.from(new Set(allProjects.map((p) => p.category))).sort();

  const projects = allProjects.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.category.toLowerCase().includes(search.toLowerCase());
    const isArchived = (p.status || "").toLowerCase() === "archived";
    const matchesStatus =
      statusFilter === "all" || (statusFilter === "archived" ? isArchived : !isArchived);
    const matchesCategory = categoryFilter === "all" || p.category === categoryFilter;
    return matchesSearch && matchesStatus && matchesCategory;
  });

  const handleRenameSubmit = async (id: string) => {
    const trimmed = renameValue.trim();
    if (trimmed.length < 2) {
      pushToast({ title: "Name too short", description: "Enter at least 2 characters.", variant: "error" });
      return;
    }
    setBusyId(id);
    try {
      await api.updateProject(id, { name: trimmed });
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      setEditingId(null);
      pushToast({ title: "Project renamed", description: trimmed, variant: "success" });
    } catch (err) {
      pushToast({ title: "Rename failed", description: err instanceof Error ? err.message : "Error", variant: "error" });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleArchive = async (id: string, currentStatus: string, name: string) => {
    const nextStatus = currentStatus.toLowerCase() === "archived" ? "analyzed" : "archived";
    setBusyId(id);
    try {
      await api.updateProject(id, { status: nextStatus });
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      pushToast({
        title: nextStatus === "archived" ? "Project archived" : "Project restored",
        description: name,
        variant: "default",
      });
    } catch (err) {
      pushToast({ title: "Update failed", description: err instanceof Error ? err.message : "Error", variant: "error" });
    } finally {
      setBusyId(null);
    }
  };

  const handleDuplicate = async (id: string) => {
    setBusyId(id);
    try {
      const copy = await api.duplicateProject(id);
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      pushToast({ title: "Project duplicated", description: copy.project.name, variant: "success" });
    } catch (err) {
      pushToast({ title: "Duplicate failed", description: err instanceof Error ? err.message : "Error", variant: "error" });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    try {
      await api.deleteProject(id);
      setConfirmDeleteId(null);
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      pushToast({ title: "Project deleted", description: name, variant: "default" });
    } catch (err) {
      pushToast({
        title: "Cannot delete project",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    }
  };

  return (
    <AppShell
      title="Project History & Archive"
      subtitle="Search, filter, rename, duplicate, archive, and revisit brief versions"
      actions={
        <Link href="/analyze">
          <Button size="sm" className="bg-[#315EF5] hover:bg-[#172443] text-white">
            <FilePlus2 className="w-3.5 h-3.5" /> New Analysis
          </Button>
        </Link>
      }
    >
      <div className="space-y-6 max-w-6xl mx-auto">
        <div className="rounded-xl bg-white dark:bg-[#172443] border border-[#E2E6F0] dark:border-[#232F4F] p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#315EF5] absolute left-3.5 top-3" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects by name or category..."
              className="pl-10 bg-[#F7F8FA] dark:bg-[#1D2A4A]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(["active", "archived", "all"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 h-9 rounded-lg text-xs font-semibold capitalize transition ${
                  statusFilter === st
                    ? "bg-[#315EF5] text-white"
                    : "bg-[#F1F4FA] dark:bg-[#1D2A4A] text-[#555F72] dark:text-[#A1ABC2] hover:text-[#172443]"
                }`}
              >
                {st}
              </button>
            ))}

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="h-9 rounded-lg border border-[#C4C5D8] dark:border-[#3A4667] bg-[#F7F8FA] dark:bg-[#1D2A4A] px-3 text-xs text-[#20283A] dark:text-white"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <span className="font-mono text-xs text-[#798398] pl-1">
              {projects.length} {projects.length === 1 ? "project" : "projects"}
            </span>
          </div>
        </div>

        {isLoading ? (
          <Card className="p-8 text-center text-sm text-[#798398] rounded-xl">
            Loading projects...
          </Card>
        ) : projects.length === 0 ? (
          <Card className="p-10 text-center space-y-3 rounded-xl bg-white dark:bg-[#172443] border-[#E2E6F0]">
            <p className="text-sm text-[#555F72] dark:text-[#A1ABC2]">No matching projects found.</p>
            <Link href="/analyze">
              <Button className="bg-[#315EF5] text-white">Analyze a New Project</Button>
            </Link>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {projects.map((p) => {
              const barColor =
                p.completeness_score >= 75
                  ? "bg-[#20A779]"
                  : p.completeness_score >= 50
                  ? "bg-[#315EF5]"
                  : "bg-[#E45D68]";
              const isArchived = (p.status || "").toLowerCase() === "archived";
              const isEditing = editingId === p.id;
              return (
                <Card
                  key={p.id}
                  className="p-5 rounded-xl bg-white dark:bg-[#172443] border-[#E2E6F0] dark:border-[#232F4F] flex flex-col justify-between gap-4 hover:border-[#315EF5]/45 transition-all"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge variant="blue">{p.category}</Badge>
                        <Badge variant={riskVariant(p.risk_level)}>
                          {(p.risk_level || "medium").toUpperCase()} RISK
                        </Badge>
                        {isArchived && <Badge variant="neutral">ARCHIVED</Badge>}
                      </div>
                      <span className="font-mono text-xs font-bold text-[#172443] dark:text-white tabular-nums">
                        {p.completeness_score}/100
                      </span>
                    </div>

                    {isEditing ? (
                      <div className="flex items-center gap-2">
                        <Input
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          className="h-9 text-sm"
                          aria-label="New project name"
                        />
                        <button
                          type="button"
                          disabled={busyId === p.id}
                          onClick={() => handleRenameSubmit(p.id)}
                          aria-label="Save rename"
                          className="p-2 rounded-lg bg-[#20A779] text-white"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          aria-label="Cancel rename"
                          className="p-2 rounded-lg border border-[#E2E6F0]"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-heading font-bold text-lg text-[#172443] dark:text-white">
                          {p.name}
                        </h3>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(p.id);
                            setRenameValue(p.name);
                          }}
                          aria-label={`Rename ${p.name}`}
                          className="p-1.5 rounded-lg text-[#798398] hover:text-[#315EF5] hover:bg-[#EAF0FF] transition"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    <p className="text-xs text-[#555F72] dark:text-[#A1ABC2] line-clamp-2 leading-relaxed">
                      {p.summary}
                    </p>

                    <div className="h-1.5 w-full rounded-full bg-[#F1F4FA] dark:bg-[#1D2A4A] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barColor}`}
                        style={{ width: `${Math.max(8, p.completeness_score)}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[#E2E6F0] dark:border-[#232F4F] gap-2 flex-wrap">
                    <span className="text-xs font-mono text-[#798398]">
                      Updated {new Date(p.updated_at).toLocaleDateString()}
                    </span>
                    <div className="inline-flex items-center gap-1.5">
                      <Link href={`/projects/${p.id}/brief`} onClick={() => setActiveProjectId(p.id)}>
                        <Button size="sm" variant="outline">
                          Brief
                        </Button>
                      </Link>
                      <Link href={`/projects/${p.id}`} onClick={() => setActiveProjectId(p.id)}>
                        <Button size="sm" className="bg-[#315EF5] hover:bg-[#172443] text-white">
                          Workspace <ArrowRight className="w-3.5 h-3.5" />
                        </Button>
                      </Link>
                      <button
                        type="button"
                        disabled={busyId === p.id}
                        onClick={() => handleDuplicate(p.id)}
                        aria-label={`Duplicate ${p.name}`}
                        title="Duplicate project"
                        className="p-2 rounded-lg text-[#798398] hover:text-[#315EF5] hover:bg-[#EAF0FF] transition"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={busyId === p.id}
                        onClick={() => handleToggleArchive(p.id, p.status || "analyzed", p.name)}
                        aria-label={`${isArchived ? "Restore" : "Archive"} ${p.name}`}
                        title={isArchived ? "Restore project" : "Archive project"}
                        className="p-2 rounded-lg text-[#798398] hover:text-[#172443] hover:bg-[#F1F4FA] transition"
                      >
                        {isArchived ? <ArchiveRestore className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
                      </button>
                      {confirmDeleteId === p.id ? (
                        <div className="inline-flex items-center gap-1 rounded-lg bg-[#FFEDEC] px-2 py-1 border border-[#E45D68]">
                          <button
                            type="button"
                            onClick={() => handleDelete(p.id, p.name)}
                            className="text-[11px] font-bold text-[#AA3240] hover:underline px-1"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-[11px] text-[#555F72] hover:text-[#172443] px-1"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(p.id)}
                          aria-label={`Delete ${p.name}`}
                          title="Delete project"
                          className="p-2 rounded-lg text-[#798398] hover:text-[#E45D68] hover:bg-[#FFEDEC] transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
