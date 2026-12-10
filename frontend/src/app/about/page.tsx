import React from "react";
import Link from "next/link";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { PublicNav } from "@/components/layout/PublicNav";
import { Badge, Button, Card } from "@/components/ui/primitives";

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <PublicNav />
      <main className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
        <div className="space-y-3">
          <Badge variant="mint">About BriefReady X</Badge>
          <h1 className="font-heading font-extrabold text-4xl text-ink">
            Clarity Before Complexity.
          </h1>
          <p className="text-base text-ink-secondary leading-relaxed">
            Most software delays and budget overruns start before a single line of code is
            written—when ambiguous client requests are treated as complete specifications.
            BriefReady X was engineered for TryHackingMe Hackathon Round 2 to solve requirement
            ambiguity with verifiable AI intelligence.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Card className="p-6 space-y-2">
            <h2 className="font-heading font-bold text-lg text-ink">Our Core Principle</h2>
            <p className="text-sm text-ink-secondary leading-relaxed">
              AI should never silently invent business rules or disguise assumptions as client-confirmed
              facts. Every confirmed requirement in BriefReady X must trace back to an exact quote
              in the source document.
            </p>
          </Card>
          <Card className="p-6 space-y-2">
            <h2 className="font-heading font-bold text-lg text-ink">Built For</h2>
            <p className="text-sm text-ink-secondary leading-relaxed">
              Software developers, freelancers, agencies, product managers, startup founders, and
              business analysts who need fast, defensible project scopes and client sign-off
              checklists.
            </p>
          </Card>
        </div>

        <Link href="/analyze">
          <Button size="lg">Try BriefReady X</Button>
        </Link>
      </main>
      <PublicFooter />
    </div>
  );
}
