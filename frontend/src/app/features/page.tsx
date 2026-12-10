import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Download,
  FileEdit,
  GitBranch,
  History,
  Radar,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { PublicNav } from "@/components/layout/PublicNav";
import { Badge, Button, Card } from "@/components/ui/primitives";

const FEATURE_LIST = [
  {
    icon: ShieldCheck,
    title: "Evidence-Grounded Classification",
    desc: "Every Confirmed and Unclear requirement is linked to an exact verbatim quote with character offsets. Unverifiable claims are automatically flagged for human review.",
  },
  {
    icon: AlertTriangle,
    title: "Automatic Contradiction Detection",
    desc: "Spots opposing rules inside the same request (e.g., mandatory registration vs. guest checkout) and presents both quotes side-by-side without auto-guessing.",
  },
  {
    icon: FileEdit,
    title: "12-Section TipTap Rich Brief Editor",
    desc: "Edit, reorder, add, or remove sections with undo/redo, autosave, version snapshots, and one-click clipboard copy.",
  },
  {
    icon: Bot,
    title: "BriefReady Assistant (Context-Aware AI)",
    desc: "Ask questions about any requirement, contradiction, or deliverable. Propose requirement edits or new client questions with explicit confirmation before applying.",
  },
  {
    icon: Radar,
    title: "Scope Creep Radar & Risk Matrix",
    desc: "Visualizes hidden functionality, unspecified integrations, and business-rule gaps using an interactive radar chart and severity matrix.",
  },
  {
    icon: GitBranch,
    title: "React Flow Dependency Intelligence",
    desc: "Interactive node graph showing functional, technical, integration, and blocker chains, separating explicit from AI-inferred links.",
  },
  {
    icon: Zap,
    title: "What-If Impact Preview",
    desc: "Simulate proposed scope changes before committing—comparing effort, testing surface, dependencies, and timeline deltas with transparent assumptions.",
  },
  {
    icon: History,
    title: "Immutable Version History & Diff",
    desc: "Every milestone creates a snapshot you can inspect, compare side-by-side, or restore without losing prior revisions.",
  },
  {
    icon: Download,
    title: "Multi-Format Export Center",
    desc: "Export executive-ready PDFs, editable Microsoft Word (.docx), structured JSON, clean Markdown, and plain text briefs.",
  },
];

export default function FeaturesPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <PublicNav />
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
        <div className="max-w-3xl space-y-3">
          <Badge variant="blue">Platform Capabilities</Badge>
          <h1 className="font-heading font-extrabold text-4xl text-ink">
            Built for Engineering Clarity, Not Generic Summaries
          </h1>
          <p className="text-base text-ink-secondary">
            Explore how BriefReady X bridges the gap between ambiguous client discovery calls and
            production-ready technical specifications.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURE_LIST.map((f) => {
            const Icon = f.icon;
            return (
              <Card key={f.title} className="p-6 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-[#4169E1]/10 text-[#4169E1] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="font-heading font-bold text-lg text-ink">{f.title}</h2>
                <p className="text-sm text-ink-secondary leading-relaxed">{f.desc}</p>
              </Card>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <Link href="/analyze">
            <Button size="lg">Start New Analysis</Button>
          </Link>
          <Link href="/how-it-works">
            <Button size="lg" variant="outline">
              See the 9-Stage Pipeline
            </Button>
          </Link>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
