"use client";

import React from "react";
import Link from "next/link";
import { CheckCircle2, Cpu, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Button, Card } from "@/components/ui/primitives";

const STAGES = [
  "1. Reading request & sanitizing untrusted document text",
  "2. Extracting atomic requirements with exact source quotes",
  "3. Mapping & verifying evidence offsets deterministically",
  "4. Classifying Confirmed, Unclear & Missing decisions",
  "5. Detecting logical contradictions within client statements",
  "6. Identifying functional, technical & blocker dependencies",
  "7. Generating categorized deliverables checklist",
  "8. Preparing prioritized client questions & assembling brief",
  "9. Enforcing strict Pydantic schema validation",
];

export default function ProcessingPage() {
  return (
    <AppShell
      title="AI Processing Pipeline"
      subtitle="Overview of the real-time 9-stage intelligence execution"
    >
      <div className="max-w-2xl mx-auto py-6 space-y-6">
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#4169E1]/10 text-[#4169E1] flex items-center justify-center">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <Badge variant="blue">NO FAKE PROGRESS</Badge>
              <h2 className="font-heading font-bold text-lg text-ink mt-1">
                Real-Time Pipeline Stages
              </h2>
            </div>
          </div>
          <p className="text-sm text-ink-secondary">
            When you click <strong>Analyze Project</strong>, the backend runs these 9 stages via
            FastAPI and Google Gemini, returning verified JSON or an honest service error.
          </p>
          <div className="space-y-2">
            {STAGES.map((s) => (
              <div
                key={s}
                className="flex items-center gap-2.5 rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-ink"
              >
                <CheckCircle2 className="w-4 h-4 text-[#27B889] shrink-0" />
                <span>{s}</span>
              </div>
            ))}
          </div>
          <div className="pt-2 flex items-center justify-between">
            <span className="text-xs text-ink-secondary flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#4169E1]" /> Evidence Verified
            </span>
            <Link href="/analyze">
              <Button>Go to New Analysis</Button>
            </Link>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
