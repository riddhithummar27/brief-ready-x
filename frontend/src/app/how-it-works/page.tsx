import React from "react";
import Link from "next/link";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { PublicNav } from "@/components/layout/PublicNav";
import { Badge, Button, Card } from "@/components/ui/primitives";

const STAGES = [
  { stage: "Stage 1", name: "Requirement Extraction", desc: "Parses raw text, PDF, DOCX, or TXT into atomic requirement candidates with exact source quotes." },
  { stage: "Stage 2", name: "Classification Engine", desc: "Categorizes items into Confirmed, Unclear, Missing Decisions, and Contradictory without guessing." },
  { stage: "Stage 3", name: "Evidence Validation", desc: "Deterministically verifies every quotation against the original input and computes highlight offsets." },
  { stage: "Stage 4", name: "Contradiction Detection", desc: "Pairs conflicting requirements side-by-side and locks resolution until a human decides." },
  { stage: "Stage 5", name: "Deliverable Generation", desc: "Produces engineering checklists across 8 categories, distinguishing requested vs. AI-suggested items." },
  { stage: "Stage 6", name: "Client Question Generation", desc: "Prioritizes critical questions that unblock architecture, payment, and compliance decisions." },
  { stage: "Stage 7", name: "Risk & Dependency Analysis", desc: "Maps scope creep risks and functional/technical dependency graphs." },
  { stage: "Stage 8", name: "Brief Assembly & Scoring", desc: "Compiles the 12-section editable brief and calculates an explainable rule-based readiness score." },
  { stage: "Stage 9", name: "Pydantic Validation", desc: "Enforces strict schema contracts and retries safely—never fabricating data on failure." },
];

export default function HowItWorksPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <PublicNav />
      <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
        <div className="max-w-3xl space-y-3">
          <Badge variant="violet">Multi-Stage AI Architecture</Badge>
          <h1 className="font-heading font-extrabold text-4xl text-ink">
            How the 9-Stage Intelligence Engine Works
          </h1>
          <p className="text-base text-ink-secondary">
            Instead of a single fragile summarization prompt, BriefReady X executes a disciplined
            multi-stage pipeline with deterministic evidence verification.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {STAGES.map((s) => (
            <Card key={s.stage} className="p-5 space-y-2">
              <span className="text-xs font-mono font-semibold text-[#4169E1]">{s.stage}</span>
              <h2 className="font-heading font-bold text-base text-ink">{s.name}</h2>
              <p className="text-sm text-ink-secondary leading-relaxed">{s.desc}</p>
            </Card>
          ))}
        </div>

        <div className="flex gap-3">
          <Link href="/analyze">
            <Button size="lg">Run Analysis Now</Button>
          </Link>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
