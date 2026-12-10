import React from "react";
import Link from "next/link";
import { BookOpen, HelpCircle, ShieldCheck, Sparkles } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button, Card } from "@/components/ui/primitives";

const FAQS = [
  {
    q: "How does BriefReady X prevent AI hallucinations?",
    a: "Stage 3 of our pipeline deterministically checks every Confirmed, Unclear, and Contradictory quote against the raw client text. Any claim without a verbatim match is automatically flagged as 'Needs Verification'.",
  },
  {
    q: "Can hackathon judges test the platform without registering?",
    a: "Yes. Click 'Try Live Demo' on the landing page or go directly to New Analysis. Your data is isolated per browser session using HMAC-signed session tokens.",
  },
  {
    q: "What file formats are supported for upload?",
    a: "PDF (via PyMuPDF), Microsoft Word .docx (via python-docx), and plain-text .txt files up to 10 MB.",
  },
  {
    q: "What happens when the BriefReady Assistant proposes a change?",
    a: "Assistant edits—such as adding a requirement, creating a client question, or rewriting a brief section—are shown in a preview card and require your explicit confirmation click before updating the database.",
  },
];

export default function HelpCenterPage() {
  return (
    <AppShell
      title="Help Center"
      subtitle="Quickstart guide, evidence rules, and hackathon walkthrough"
    >
      <div className="max-w-4xl mx-auto space-y-6">
        <Card className="p-6 space-y-3 bg-gradient-to-r from-[#111B35] to-[#1D2B4A] text-white border-none">
          <div className="flex items-center gap-2 text-xs font-mono text-[#7FA0FF]">
            <Sparkles className="w-4 h-4" /> 60-SECOND WORKFLOW
          </div>
          <h2 className="font-heading font-bold text-xl">
            Vague Request &rarr; Evidence Analysis &rarr; Edit Brief &rarr; Copy / Export
          </h2>
          <p className="text-sm text-white/80">
            Start in New Analysis or load the NovaCart Live Demo, click highlighted phrases in the
            left panel to inspect quotes, edit in TipTap, ask the floating Assistant, and export PDF.
          </p>
          <div className="flex gap-2 pt-1">
            <Link href="/analyze">
              <Button variant="mint" size="sm">
                Start New Analysis
              </Button>
            </Link>
            <Link href="/dashboard">
              <Button variant="primary" size="sm">
                Go to Dashboard
              </Button>
            </Link>
          </div>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {FAQS.map((item) => (
            <Card key={item.q} className="p-5 space-y-2">
              <h3 className="font-heading font-bold text-sm text-ink flex items-start gap-2">
                <HelpCircle className="w-4 h-4 text-[#4169E1] shrink-0 mt-0.5" />
                <span>{item.q}</span>
              </h3>
              <p className="text-xs text-ink-secondary leading-relaxed">{item.a}</p>
            </Card>
          ))}
        </div>

        <Card className="p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-[#27B889]" />
            <div>
              <p className="text-sm font-semibold text-ink">Need deeper pipeline documentation?</p>
              <p className="text-xs text-ink-secondary">
                Inspect the interactive 9-stage breakdown or Swagger API docs at /docs on the backend.
              </p>
            </div>
          </div>
          <Link href="/how-it-works">
            <Button size="sm" variant="outline">
              <BookOpen className="w-3.5 h-3.5" /> How It Works
            </Button>
          </Link>
        </Card>
      </div>
    </AppShell>
  );
}
