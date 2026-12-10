"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  GitBranch,
  HelpCircle,
  Layers,
  Radar,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { cn } from "@/components/ui/primitives";

const SourcePrism3D = dynamic(
  () => import("@/components/three/MiniCapabilities3D").then((m) => m.SourcePrism3D),
  { ssr: false, loading: () => <div className="w-full h-60 rounded-2xl bg-[#E8E5FF]/40 animate-pulse" /> }
);

const DependencyGraph3D = dynamic(
  () => import("@/components/three/MiniCapabilities3D").then((m) => m.DependencyGraph3D),
  { ssr: false, loading: () => <div className="w-full h-64 rounded-2xl bg-[#1A2240] animate-pulse" /> }
);

const QUOTE_SAMPLES = [
  {
    id: "REQ-001",
    label: "Account Login",
    status: "Confirmed",
    color: "#65DCD0",
    quote: "Users must create an account before purchasing so we can build profiles.",
  },
  {
    id: "REQ-014",
    label: "Live Tracking SLA",
    status: "Unclear",
    color: "#C9BFFF",
    quote: "Add live order tracking and make it fast and secure.",
  },
  {
    id: "REQ-201",
    label: "Guest Checkout Conflict",
    status: "Contradiction",
    color: "#FF7058",
    quote: "customers should be able to purchase without registering",
  },
];

const MISSING_SIGNALS = [
  { code: "GAP-01", area: "Payment Gateway", impact: "Critical", detail: "No PSP (Stripe, Razorpay, Adyen) or currency/tax rules named." },
  { code: "GAP-02", area: "Refund & Returns", impact: "High", detail: "Return window, restocking rules & automated refund triggers absent." },
  { code: "GAP-03", area: "Shipping SLAs", impact: "Medium", detail: "Carrier webhooks and real-time GPS polling interval unspecified." },
];

const INITIAL_DELIVERABLES = [
  { id: "d1", title: "Responsive Storefront & Catalog Search", tag: "Frontend", origin: "Explicitly Requested", done: true },
  { id: "d2", title: "Order Fulfillment & Admin Portal", tag: "Backend", origin: "Explicitly Requested", done: true },
  { id: "d3", title: "PCI-Compliant Payment Adapter + Webhook Retry", tag: "Security", origin: "AI Suggested", done: false },
  { id: "d4", title: "Guest vs. Account Merge State Machine", tag: "Architecture", origin: "AI Suggested", done: false },
];

const CLIENT_QUESTIONS = [
  { id: "q1", priority: "Critical", text: "Should checkout enforce account registration, allow guest checkout, or use post-purchase account claiming?" },
  { id: "q2", priority: "Critical", text: "Which payment processor and settlement currencies are required for launch?" },
  { id: "q3", priority: "High", text: "What response-time SLA defines 'fast' under peak flash-sale traffic?" },
];

export function ProductIntelligenceShowcase() {
  const [selectedQuoteId, setSelectedQuoteId] = useState("REQ-001");
  const [conflictTab, setConflictTab] = useState<"pair" | "resolution">("pair");
  const [activeGap, setActiveGap] = useState("GAP-01");
  const [deliverables, setDeliverables] = useState(INITIAL_DELIVERABLES);
  const [priorityFilter, setPriorityFilter] = useState<"All" | "Critical" | "High">("All");
  const [copiedQ, setCopiedQ] = useState<string | null>(null);

  const activeSample = QUOTE_SAMPLES.find((q) => q.id === selectedQuoteId) ?? QUOTE_SAMPLES[0];
  const filteredQuestions =
    priorityFilter === "All"
      ? CLIENT_QUESTIONS
      : CLIENT_QUESTIONS.filter((q) => q.priority === priorityFilter);

  const toggleDeliverable = (id: string) => {
    setDeliverables((prev) => prev.map((d) => (d.id === id ? { ...d, done: !d.done } : d)));
  };

  const handleCopyQuestion = (id: string, text: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedQ(id);
    setTimeout(() => setCopiedQ(null), 1500);
  };

  return (
    <section className="relative bg-[#F7F5EF] dark:bg-[#0B1020] py-24 sm:py-32 border-t border-[#11162B]/10 dark:border-white/10 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20">
        {/* Section Header */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-8 space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#425CFF]/25 bg-[#E8E5FF] px-3.5 py-1 text-xs font-mono uppercase tracking-widest text-[#11162B]">
              <Sparkles className="w-3.5 h-3.5 text-[#425CFF]" />
              04 / Product Intelligence
            </div>
            <h2 className="font-heading font-extrabold text-4xl sm:text-6xl leading-[0.98] tracking-tight text-[#11162B] dark:text-[#F7F5EF]">
              Six specialized engines.
              <br />
              <span className="text-[#425CFF]">Zero blind spots.</span>
            </h2>
          </div>
          <p className="lg:col-span-4 text-sm sm:text-base text-[#5D647D] dark:text-[#A2AAC4] leading-relaxed">
            Every capability maps directly to deterministic verification, interactive visualizations,
            and structured engineering outputs—never generic chat summaries.
          </p>
        </div>

        {/* Composition 1: Requirement Intelligence (12-col Asymmetric Feature with 3D Prism) */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5 }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center rounded-[2rem] bg-white dark:bg-[#11162B] border border-[#11162B]/10 dark:border-white/10 p-6 sm:p-10 shadow-soft"
        >
          <div className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-[#F7F5EF] via-[#E8E5FF]/55 to-[#65DCD0]/20 dark:from-[#1A2240] dark:to-[#11162B] border border-[#11162B]/10 dark:border-white/10 p-4">
            <div className="flex items-center justify-between px-2 pt-1">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#425CFF]">
                3D Source Prism
              </span>
              <span className="font-mono text-[11px] text-[#5D647D] dark:text-[#A2AAC4]">
                Hover to accelerate
              </span>
            </div>
            <SourcePrism3D />
          </div>

          <div className="lg:col-span-7 space-y-5">
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-xl bg-[#65DCD0]/25 text-[#11162B] dark:text-[#65DCD0] flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5" />
              </span>
              <div>
                <p className="font-mono text-[11px] uppercase tracking-widest text-[#425CFF]">
                  01 / Requirement Intelligence
                </p>
                <h3 className="font-heading font-bold text-2xl sm:text-3xl text-[#11162B] dark:text-white">
                  Character-level evidence verification
                </h3>
              </div>
            </div>

            <p className="text-sm sm:text-base text-[#5D647D] dark:text-[#A2AAC4] leading-relaxed">
              Every extracted requirement is matched deterministically against exact substrings in
              the client&apos;s raw document—unverified claims are automatically flagged for review.
            </p>

            {/* Interactive Quote Switcher */}
            <div className="flex flex-wrap gap-2">
              {QUOTE_SAMPLES.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setSelectedQuoteId(q.id)}
                  className={cn(
                    "px-3.5 py-2 rounded-xl text-xs font-mono transition-all border flex items-center gap-2",
                    selectedQuoteId === q.id
                      ? "bg-[#11162B] text-white border-[#11162B] dark:bg-[#425CFF] dark:border-[#425CFF]"
                      : "bg-[#F7F5EF] dark:bg-[#1A2240] text-[#11162B] dark:text-[#F7F5EF] border-[#11162B]/10 hover:border-[#425CFF]"
                  )}
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: q.color }} />
                  {q.id} &middot; {q.label}
                </button>
              ))}
            </div>

            <div className="rounded-2xl bg-[#F7F5EF] dark:bg-[#0B1020] border border-[#11162B]/10 dark:border-white/10 p-4 font-mono text-xs leading-relaxed text-[#5D647D] dark:text-[#A2AAC4]">
              <span className="text-[10px] uppercase tracking-widest text-[#425CFF] block mb-2">
                Verified Raw Client Excerpt ({activeSample.status})
              </span>
              &ldquo;
              {activeSample.id === "REQ-001" ? (
                <>
                  <mark className="rounded px-1 py-0.5 bg-[#65DCD0]/45 text-[#11162B] font-semibold">
                    {activeSample.quote}
                  </mark>{" "}
                  Also, customers should be able to purchase without registering. Add live order
                  tracking and make it fast and secure.
                </>
              ) : activeSample.id === "REQ-014" ? (
                <>
                  Users must create an account before purchasing so we can build profiles. Also,
                  customers should be able to purchase without registering.{" "}
                  <mark className="rounded px-1 py-0.5 bg-[#C9BFFF]/65 text-[#11162B] font-semibold">
                    {activeSample.quote}
                  </mark>
                </>
              ) : (
                <>
                  Users must create an account before purchasing so we can build profiles. Also,{" "}
                  <mark className="rounded px-1 py-0.5 bg-[#FF7058]/35 text-[#11162B] font-semibold">
                    {activeSample.quote}
                  </mark>
                  . Add live order tracking and make it fast and secure.
                </>
              )}
              &rdquo;
            </div>
          </div>
        </motion.div>

        {/* Composition 2 & 3: Contradiction Detection (Coral/Navy) + Missing Information (Lime/Ivory) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* 02 / Contradiction Detection */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-6 rounded-[2rem] bg-[#11162B] text-white p-7 sm:p-9 flex flex-col justify-between gap-6 relative overflow-hidden"
          >
            <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-[#FF7058]/20 blur-3xl pointer-events-none" />
            <div className="space-y-3 relative z-10">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-widest text-[#FF7058]">
                  02 / Contradiction Detection
                </span>
                <AlertTriangle className="w-5 h-5 text-[#FF7058]" />
              </div>
              <h3 className="font-heading font-bold text-2xl sm:text-3xl">
                Side-by-side conflict pairing—never silent guesses
              </h3>
              <p className="text-sm text-white/75 leading-relaxed">
                Conflicting statements are linked with tension diagnostics so your team resolves
                mutually exclusive logic before writing a single line of code.
              </p>
            </div>

            <div className="space-y-3 relative z-10">
              <div className="inline-flex rounded-xl bg-white/10 p-1 text-xs font-mono">
                <button
                  type="button"
                  onClick={() => setConflictTab("pair")}
                  className={cn(
                    "px-3 py-1.5 rounded-lg transition",
                    conflictTab === "pair" ? "bg-[#FF7058] text-white" : "text-white/70 hover:text-white"
                  )}
                >
                  Conflict Pair
                </button>
                <button
                  type="button"
                  onClick={() => setConflictTab("resolution")}
                  className={cn(
                    "px-3 py-1.5 rounded-lg transition",
                    conflictTab === "resolution" ? "bg-[#65DCD0] text-[#11162B] font-semibold" : "text-white/70 hover:text-white"
                  )}
                >
                  Resolution Prompt
                </button>
              </div>

              {conflictTab === "pair" ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-[#FF7058]/45 bg-[#FF7058]/10 p-4 space-y-1.5">
                    <span className="font-mono text-[10px] uppercase text-[#FF7058]">Statement A</span>
                    <p className="text-xs leading-relaxed text-white">
                      &ldquo;Users must create an account before purchasing.&rdquo;
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#D2F36B]/45 bg-[#D2F36B]/10 p-4 space-y-1.5">
                    <span className="font-mono text-[10px] uppercase text-[#D2F36B]">Statement B</span>
                    <p className="text-xs leading-relaxed text-white">
                      &ldquo;Customers can buy without registering.&rdquo;
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-[#65DCD0]/40 bg-[#65DCD0]/10 p-4 text-xs text-white/90 leading-relaxed">
                  <span className="font-mono text-[10px] uppercase text-[#65DCD0] block mb-1">
                    Recommended Client Decision
                  </span>
                  Support guest checkout by default with optional one-click account creation on the
                  order confirmation screen.
                </div>
              )}
            </div>
          </motion.div>

          {/* 03 / Missing Information Detection */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="lg:col-span-6 rounded-[2rem] bg-gradient-to-br from-[#D2F36B]/45 via-[#F7F5EF] to-[#E8E5FF]/60 dark:from-[#1A2240] dark:via-[#11162B] dark:to-[#1A2240] border border-[#11162B]/12 dark:border-white/10 p-7 sm:p-9 flex flex-col justify-between gap-6"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-widest text-[#11162B] dark:text-[#D2F36B]">
                  03 / Missing Information Detection
                </span>
                <Layers className="w-5 h-5 text-[#425CFF]" />
              </div>
              <h3 className="font-heading font-bold text-2xl sm:text-3xl text-[#11162B] dark:text-white">
                Surfaces what the client forgot to mention
              </h3>
              <p className="text-sm text-[#5D647D] dark:text-[#A2AAC4] leading-relaxed">
                Cross-checks architecture, payments, compliance, and SLAs to spotlight silent gaps
                before sprint commitments lock in.
              </p>
            </div>

            <div className="space-y-2.5">
              {MISSING_SIGNALS.map((gap) => {
                const selected = activeGap === gap.code;
                return (
                  <button
                    key={gap.code}
                    type="button"
                    onClick={() => setActiveGap(gap.code)}
                    className={cn(
                      "w-full text-left rounded-2xl p-3.5 transition-all border",
                      selected
                        ? "bg-[#11162B] text-white border-[#11162B]"
                        : "bg-white/80 dark:bg-[#11162B]/60 text-[#11162B] dark:text-white border-[#11162B]/10 hover:border-[#425CFF]"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-[#D2F36B] text-[#11162B] text-[10px]">
                          {gap.code}
                        </span>
                        {gap.area}
                      </span>
                      <span
                        className={cn(
                          "font-mono text-[10px] uppercase",
                          selected ? "text-[#D2F36B]" : "text-[#FF7058]"
                        )}
                      >
                        {gap.impact} Gap
                      </span>
                    </div>
                    {selected && (
                      <p className="text-xs text-white/80 mt-2 leading-relaxed">{gap.detail}</p>
                    )}
                  </button>
                );
              })}
            </div>
          </motion.div>
        </div>

        {/* Composition 4 & 5: Deliverables Generation + Client Question Generator */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* 04 / Deliverables Generation */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-7 rounded-[2rem] bg-white dark:bg-[#11162B] border border-[#11162B]/10 dark:border-white/10 p-7 sm:p-9 space-y-6 shadow-soft"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-2">
                <span className="font-mono text-[11px] uppercase tracking-widest text-[#425CFF]">
                  04 / Deliverables Generation
                </span>
                <h3 className="font-heading font-bold text-2xl sm:text-3xl text-[#11162B] dark:text-white">
                  Explicitly requested vs. AI-suggested scope
                </h3>
              </div>
              <span className="rounded-full bg-[#65DCD0]/25 px-3 py-1 font-mono text-xs text-[#11162B] dark:text-[#65DCD0]">
                {deliverables.filter((d) => d.done).length}/{deliverables.length} Scoped
              </span>
            </div>

            <div className="space-y-2.5">
              {deliverables.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleDeliverable(item.id)}
                  className="w-full flex items-center justify-between gap-3 rounded-2xl border border-[#11162B]/10 dark:border-white/10 bg-[#F7F5EF]/75 dark:bg-[#1A2240]/60 px-4 py-3 text-left hover:border-[#425CFF] transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={cn(
                        "w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition",
                        item.done
                          ? "bg-[#425CFF] border-[#425CFF] text-white"
                          : "border-[#11162B]/25 dark:border-white/25"
                      )}
                    >
                      {item.done && <Check className="w-3.5 h-3.5" />}
                    </span>
                    <span
                      className={cn(
                        "text-sm font-medium truncate",
                        item.done ? "text-[#11162B] dark:text-white" : "text-[#5D647D] dark:text-[#A2AAC4]"
                      )}
                    >
                      {item.title}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="hidden sm:inline-block font-mono text-[10px] px-2 py-0.5 rounded-full bg-[#E8E5FF] text-[#11162B]">
                      {item.origin}
                    </span>
                    <span className="font-mono text-[10px] uppercase text-[#425CFF]">{item.tag}</span>
                  </div>
                </button>
              ))}
            </div>
          </motion.div>

          {/* 05 / Client Question Generator */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="lg:col-span-5 rounded-[2rem] bg-[#E8E5FF] dark:bg-[#1A2240] p-7 sm:p-9 flex flex-col justify-between gap-5"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-widest text-[#425CFF] dark:text-[#C9BFFF]">
                  05 / Client Question Generator
                </span>
                <HelpCircle className="w-5 h-5 text-[#425CFF] dark:text-[#C9BFFF]" />
              </div>
              <h3 className="font-heading font-bold text-2xl text-[#11162B] dark:text-white">
                Decision-ready stakeholder prompts
              </h3>

              <div className="flex gap-1.5 pt-1">
                {(["All", "Critical", "High"] as const).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setPriorityFilter(level)}
                    className={cn(
                      "px-3 py-1 rounded-full text-xs font-mono transition",
                      priorityFilter === level
                        ? "bg-[#11162B] text-white"
                        : "bg-white/70 dark:bg-[#11162B]/40 text-[#11162B] dark:text-white/80 hover:bg-white"
                    )}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              {filteredQuestions.map((q) => (
                <div
                  key={q.id}
                  className="rounded-2xl bg-white/90 dark:bg-[#11162B]/85 p-3.5 border border-[#11162B]/10 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <span
                      className={cn(
                        "inline-block font-mono text-[10px] uppercase px-2 py-0.5 rounded-full",
                        q.priority === "Critical"
                          ? "bg-[#FF7058]/20 text-[#C93D26] dark:text-[#FF7058]"
                          : "bg-[#C9BFFF]/45 text-[#11162B] dark:text-[#C9BFFF]"
                      )}
                    >
                      {q.priority}
                    </span>
                    <p className="text-xs text-[#11162B] dark:text-white/90 leading-relaxed">{q.text}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyQuestion(q.id, q.text)}
                    aria-label={`Copy question ${q.id}`}
                    className="p-1.5 rounded-lg hover:bg-[#E8E5FF] dark:hover:bg-white/10 text-[#5D647D] shrink-0"
                  >
                    {copiedQ === q.id ? (
                      <Check className="w-3.5 h-3.5 text-[#1A8A65]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          </motion.div>
        </div>

        {/* Composition 6: Scope & Risk Analysis with Interactive 3D Dependency Graph */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5 }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center rounded-[2rem] bg-[#11162B] text-white p-6 sm:p-10 overflow-hidden relative"
        >
          <div className="absolute -left-16 -bottom-16 w-72 h-72 rounded-full bg-[#425CFF]/25 blur-3xl pointer-events-none" />
          <div className="lg:col-span-6 space-y-5 relative z-10">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-[#65DCD0]">
              <Radar className="w-4 h-4" />
              06 / Scope &amp; Risk Analysis
            </div>
            <h3 className="font-heading font-extrabold text-3xl sm:text-4xl leading-tight">
              Interactive 3D dependency &amp; scope-creep radar
            </h3>
            <p className="text-sm sm:text-base text-white/75 leading-relaxed">
              Explore upstream technical blockers, payment compliance exposure, and real-time
              impact previews before approving mid-sprint requirement changes.
            </p>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="rounded-2xl bg-white/5 border border-white/10 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-[#FF7058]">Scope Creep Risk</span>
                  <span>High</span>
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-[#D2F36B] to-[#FF7058]" />
                </div>
              </div>
              <div className="rounded-2xl bg-white/5 border border-white/10 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-[#65DCD0]">Dependency Map</span>
                  <GitBranch className="w-3.5 h-3.5 text-[#65DCD0]" />
                </div>
                <p className="text-xs text-white/75">Drag 3D graph to inspect node links</p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs font-mono text-[#D2F36B]">
              <ShieldAlert className="w-4 h-4" />
              Separates source-supported risks from speculative assumptions
              <ArrowUpRight className="w-3.5 h-3.5" />
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl bg-[#0B1020]/90 border border-white/10 p-4 relative z-10">
            <div className="flex items-center justify-between px-2 pb-1 text-[11px] font-mono text-white/60">
              <span>Interactive 3D Node Topology</span>
              <span className="text-[#65DCD0]">Drag to Orbit</span>
            </div>
            <DependencyGraph3D />
          </div>
        </motion.div>
      </div>
    </section>
  );
}
