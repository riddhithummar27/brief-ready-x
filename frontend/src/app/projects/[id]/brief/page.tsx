"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { EditorContent, useEditor } from "@tiptap/react";
import Placeholder from "@tiptap/extension-placeholder";
import StarterKit from "@tiptap/starter-kit";
import {
  ArrowDown,
  ArrowUp,
  Bold,
  Check,
  Copy,
  Download,
  History,
  Italic,
  List,
  Plus,
  Redo2,
  Save,
  Trash2,
  Undo2,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { useBriefStore } from "@/store/useBriefStore";
import type { BriefSection } from "@/types/brief";

function SectionTipTapEditor({
  section,
  onChange,
}: {
  section: BriefSection;
  onChange: (html: string) => void;
}) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({ placeholder: `Write content for ${section.title}...` }),
    ],
    content: section.content || "<p></p>",
    immediatelyRender: false,
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getHTML());
    },
  });

  useEffect(() => {
    if (editor && section.content !== editor.getHTML()) {
      editor.commands.setContent(section.content || "<p></p>", false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section.id]);

  if (!editor) return null;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1 border-b border-border pb-2">
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={`p-1.5 rounded-lg text-xs ${
            editor.isActive("bold") ? "bg-[#4169E1]/15 text-[#4169E1]" : "text-ink-secondary hover:bg-background"
          }`}
          title="Bold"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={`p-1.5 rounded-lg text-xs ${
            editor.isActive("italic") ? "bg-[#4169E1]/15 text-[#4169E1]" : "text-ink-secondary hover:bg-background"
          }`}
          title="Italic"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={`p-1.5 rounded-lg text-xs ${
            editor.isActive("bulletList") ? "bg-[#4169E1]/15 text-[#4169E1]" : "text-ink-secondary hover:bg-background"
          }`}
          title="Bullet List"
        >
          <List className="w-3.5 h-3.5" />
        </button>
        <span className="h-4 w-px bg-border mx-1" />
        <button
          type="button"
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          className="p-1.5 rounded-lg text-ink-secondary hover:bg-background disabled:opacity-40"
          title="Undo"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          className="p-1.5 rounded-lg text-ink-secondary hover:bg-background disabled:opacity-40"
          title="Redo"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="rounded-xl border border-border bg-background/50 p-3 text-sm text-ink">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}

export default function ProjectBriefEditorPage({ params }: { params: { id: string } }) {
  const queryClient = useQueryClient();
  const { pushToast } = useBriefStore();

  const [sections, setSections] = useState<BriefSection[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [saving, setSaving] = useState(false);
  const [autosaveStatus, setAutosaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [newSectionTitle, setNewSectionTitle] = useState("");
  const [copied, setCopied] = useState(false);
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["project", params.id],
    queryFn: () => api.getProject(params.id),
  });

  useEffect(() => {
    if (data?.project?.brief_sections && !hydrated) {
      const sorted = [...data.project.brief_sections].sort((a, b) => a.order - b.order);
      setSections(sorted);
      setHydrated(true);
    }
  }, [data, hydrated]);

  const scheduleAutosave = (nextSections: BriefSection[]) => {
    setAutosaveStatus("saving");
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(async () => {
      try {
        await api.saveBrief(params.id, nextSections, { createVersion: false });
        setAutosaveStatus("saved");
      } catch {
        setAutosaveStatus("idle");
      }
    }, 1200);
  };

  const updateSectionContent = (id: string, html: string) => {
    setSections((prev) => {
      const next = prev.map((s) => (s.id === id ? { ...s, content: html } : s));
      scheduleAutosave(next);
      return next;
    });
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= sections.length) return;
    const copy = [...sections];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    const reordered = copy.map((s, i) => ({ ...s, order: i + 1 }));
    setSections(reordered);
    scheduleAutosave(reordered);
  };

  const deleteSection = (id: string) => {
    const next = sections
      .filter((s) => s.id !== id)
      .map((s, i) => ({ ...s, order: i + 1 }));
    setSections(next);
    scheduleAutosave(next);
  };

  const addSection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSectionTitle.trim()) return;
    const next: BriefSection[] = [
      ...sections,
      {
        id: `sec-custom-${Date.now()}`,
        title: newSectionTitle.trim(),
        content: "<p>Enter section details here...</p>",
        order: sections.length + 1,
      },
    ];
    setSections(next);
    setNewSectionTitle("");
    scheduleAutosave(next);
  };

  const handleManualSave = async (createVersion: boolean) => {
    setSaving(true);
    try {
      await api.saveBrief(params.id, sections, {
        createVersion,
        changeSummary: createVersion ? "Saved versioned brief snapshot from TipTap editor" : "Manual brief save",
      });
      await queryClient.invalidateQueries({ queryKey: ["project", params.id] });
      setAutosaveStatus("saved");
      pushToast({
        title: createVersion ? "Saved new brief version" : "Brief saved",
        variant: "success",
      });
    } catch (err) {
      pushToast({
        title: "Save failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCopyCompleteBrief = () => {
    const plain = sections
      .map((s) => {
        const tmp = document.createElement("div");
        tmp.innerHTML = s.content;
        return `## ${s.title}\n${tmp.textContent || tmp.innerText || ""}`;
      })
      .join("\n\n");
    navigator.clipboard.writeText(`# ${data?.project.name || "Project Brief"}\n\n${plain}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
    pushToast({ title: "Copied complete brief to clipboard", variant: "success" });
  };

  const handleQuickExport = async (fmt: "pdf" | "docx" | "json" | "markdown") => {
    try {
      const { blob, filename } = await api.exportBrief(params.id, fmt);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      pushToast({ title: `Exported ${filename}`, variant: "success" });
    } catch (err) {
      pushToast({
        title: "Export failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    }
  };

  return (
    <AppShell
      projectId={params.id}
      projectName={data?.project.name}
      title="Interactive Project Brief Editor"
      subtitle="Rich TipTap editor with 12 structured sections, autosave, versioning & export"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={autosaveStatus === "saved" ? "mint" : "neutral"}>
            {autosaveStatus === "saving"
              ? "AUTOSAVING..."
              : autosaveStatus === "saved"
              ? "SAVED"
              : "READY"}
          </Badge>
          <Button size="sm" variant="outline" onClick={handleCopyCompleteBrief}>
            {copied ? <Check className="w-3.5 h-3.5 text-[#27B889]" /> : <Copy className="w-3.5 h-3.5" />}
            Copy Brief
          </Button>
          <Button size="sm" variant="outline" onClick={() => handleManualSave(false)} disabled={saving}>
            <Save className="w-3.5 h-3.5" /> Save
          </Button>
          <Button size="sm" onClick={() => handleManualSave(true)} disabled={saving}>
            <History className="w-3.5 h-3.5" /> Save Version
          </Button>
        </div>
      }
    >
      <div className="max-w-5xl mx-auto space-y-5">
        {/* Export Bar */}
        <Card className="p-3.5 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-mono text-ink-secondary">
            QUICK EXPORT FROM CURRENT BRIEF:
          </span>
          <div className="flex flex-wrap gap-2">
            {(["pdf", "docx", "markdown", "json"] as const).map((fmt) => (
              <Button key={fmt} size="sm" variant="outline" onClick={() => handleQuickExport(fmt)}>
                <Download className="w-3.5 h-3.5" /> {fmt.toUpperCase()}
              </Button>
            ))}
            <Link href={`/projects/${params.id}/export`}>
              <Button size="sm" variant="ghost">
                Export Center &rarr;
              </Button>
            </Link>
          </div>
        </Card>

        {isLoading ? (
          <Card className="p-8 text-center text-sm text-ink-secondary">Loading TipTap brief editor...</Card>
        ) : (
          <div className="space-y-4">
            {sections.map((sec, idx) => (
              <Card key={sec.id} className="p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <input
                    value={sec.title}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSections((prev) => {
                        const next = prev.map((s) => (s.id === sec.id ? { ...s, title: val } : s));
                        scheduleAutosave(next);
                        return next;
                      });
                    }}
                    className="font-heading font-bold text-base text-ink bg-transparent border-b border-transparent focus:border-[#4169E1] focus:outline-none flex-1"
                  />
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => moveSection(idx, -1)}
                      disabled={idx === 0}
                      className="p-1.5 rounded-lg hover:bg-background text-ink-secondary disabled:opacity-30"
                      title="Move section up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSection(idx, 1)}
                      disabled={idx === sections.length - 1}
                      className="p-1.5 rounded-lg hover:bg-background text-ink-secondary disabled:opacity-30"
                      title="Move section down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSection(sec.id)}
                      className="p-1.5 rounded-lg hover:bg-[#E87979]/10 text-ink-secondary hover:text-[#E87979]"
                      title="Delete section"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <SectionTipTapEditor
                  section={sec}
                  onChange={(html) => updateSectionContent(sec.id, html)}
                />
              </Card>
            ))}

            {/* Add Section */}
            <Card className="p-4">
              <form onSubmit={addSection} className="flex flex-col sm:flex-row gap-2">
                <Input
                  placeholder="Add custom section (e.g., 13. Acceptance Criteria & SLA)..."
                  value={newSectionTitle}
                  onChange={(e) => setNewSectionTitle(e.target.value)}
                />
                <Button type="submit" variant="outline" className="shrink-0">
                  <Plus className="w-4 h-4" /> Add Section
                </Button>
              </form>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}
