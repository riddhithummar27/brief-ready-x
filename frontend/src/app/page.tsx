"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  MessageSquare,
  ScanLine,
  SearchCheck,
  Shield,
  SlidersHorizontal,
  Wand2,
} from "lucide-react";
import { BriefReadyLogo } from "@/components/brand/BriefReadyLogo";
import { api } from "@/lib/api";
import { hasAuthenticatedSession } from "@/lib/session";
import type { ProjectDetail, RequirementRecord } from "@/types/brief";

const HeroDocument3D = dynamic(
  () => import("@/components/three/HeroDocument3D").then((m) => m.HeroDocument3D),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-[460px] flex items-center justify-center">
        <div className="w-60 h-80 rounded-2xl bg-white border border-[#E2E6F0] animate-pulse" />
      </div>
    ),
  }
);

type PreviewTabKey = "confirmed" | "unclear" | "missing" | "contradictory";

export default function LandingPage() {
  const [highlightAmbiguities, setHighlightAmbiguities] = useState(false);
  const [activePreviewTab, setActivePreviewTab] = useState<PreviewTabKey>("confirmed");
  const [latestDetail, setLatestDetail] = useState<ProjectDetail | null>(null);

  useEffect(() => {
    let active = true;
    if (hasAuthenticatedSession() && typeof api?.listProjects === "function") {
      api
        .listProjects()
        .then((res) => {
          if (!active || !res.projects?.length) return;
          return api.getProject(res.projects[0].id);
        })
        .then((detail) => {
          if (active && detail) setLatestDetail(detail);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const sections = document.querySelectorAll(".reveal-section");
    if (typeof window === "undefined" || !("IntersectionObserver" in window)) {
      sections.forEach((s) => s.classList.add("is-visible"));
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-visible");
            obs.unobserve(e.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    sections.forEach((s) => obs.observe(s));
    return () => obs.disconnect();
  }, []);

  const reqsByClass = (key: PreviewTabKey): RequirementRecord[] =>
    (latestDetail?.requirements || []).filter((r) => r.classification === key);

  const previewItems = reqsByClass(activePreviewTab);

  return (
    <div className="bg-light-surface text-light-on-surface font-body antialiased selection:bg-soft-blue selection:text-deep-navy min-h-screen flex flex-col">
      {/* Top Navigation */}
      <header className="sticky top-0 z-50 bg-light-surface-lowest border-b border-border-subtle">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <a
            href="#hero"
            className="flex items-center gap-2 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue rounded"
          >
            <BriefReadyLogo size={26} />
            <span className="font-headline text-[18px] font-semibold text-deep-navy tracking-tight">
              BriefReady <span className="text-primary-blue">X</span>
            </span>
          </a>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-8">
            <a
              href="#problem"
              className="font-label text-[14px] font-semibold text-muted-text hover:text-deep-navy transition-colors"
            >
              The Problem
            </a>
            <a
              href="#how-it-works"
              className="font-label text-[14px] font-semibold text-muted-text hover:text-deep-navy transition-colors"
            >
              How It Works
            </a>
            <a
              href="#engines"
              className="font-label text-[14px] font-semibold text-muted-text hover:text-deep-navy transition-colors"
            >
              Intelligence
            </a>
            <a
              href="#preview"
              className="font-label text-[14px] font-semibold text-muted-text hover:text-deep-navy transition-colors"
            >
              Live Preview
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/login"
              className="hidden sm:inline-flex items-center justify-center px-3 py-2 rounded font-label text-[14px] font-semibold text-muted-text hover:text-deep-navy transition-colors"
            >
              Login
            </Link>
            <Link
              href="/signup"
              className="hidden sm:inline-flex items-center justify-center px-3.5 py-2 rounded bg-soft-blue text-primary-blue font-label text-[14px] font-semibold hover:bg-primary-blue hover:text-white transition-colors"
            >
              Sign Up
            </Link>
            <Link
              href="/dashboard"
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 rounded bg-light-surface-lowest text-deep-navy border border-border-strong font-label text-[14px] font-semibold hover:bg-soft-blue transition-colors"
            >
              Open Workspace
            </Link>
            <Link
              href="/analyze"
              className="inline-flex items-center justify-center gap-1 px-3 sm:px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-[14px] font-semibold hover:bg-deep-navy transition-colors"
            >
              Analyze a Requirement
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* SECTION 1: HERO WITH INTERACTIVE 3D SCENE */}
        <section id="hero" className="relative overflow-hidden border-b border-border-subtle bg-light-surface-lowest">
          <div className="max-w-7xl mx-auto px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 flex flex-col gap-6 z-10">
              <div className="inline-flex items-center gap-2 self-start px-4 py-1 rounded-full bg-soft-blue border border-border-subtle">
                <span className="w-2 h-2 rounded-full bg-primary-blue" />
                <span className="font-label text-[12px] font-semibold text-on-soft-blue">
                  Understand Before You Build &middot; Clarity Before Complexity
                </span>
              </div>

              <h1 className="font-headline text-[32px] leading-[38px] md:text-[56px] md:leading-[62px] tracking-[-1.5px] font-bold text-deep-navy">
                Your Project Deserves Clarity Before Code.
              </h1>

              <p className="font-body text-[18px] leading-[28px] text-light-on-surface-variant max-w-prose">
                BriefReady X transforms vague client requests into structured, evidence-backed
                project briefs using intelligent requirement analysis.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <Link
                  href="/analyze"
                  className="inline-flex items-center justify-center gap-2 px-6 py-4 rounded bg-light-primary text-light-on-primary font-label text-[14px] font-semibold hover:bg-deep-navy transition-colors"
                >
                  <ScanLine className="w-4 h-4" aria-hidden="true" />
                  <span>Analyze a Requirement</span>
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center justify-center gap-2 px-6 py-4 rounded bg-light-surface-lowest text-deep-navy border border-border-strong font-label text-[14px] font-semibold hover:bg-soft-blue transition-colors"
                >
                  <span>Explore How It Works</span>
                </a>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-border-subtle">
                <div>
                  <p className="font-headline text-[18px] font-semibold text-deep-navy tabular-nums">
                    4-Layer
                  </p>
                  <p className="font-body text-[13px] text-light-on-surface-variant">
                    X-Ray classification
                  </p>
                </div>
                <div>
                  <p className="font-headline text-[18px] font-semibold text-deep-navy tabular-nums">
                    6 Agents
                  </p>
                  <p className="font-body text-[13px] text-light-on-surface-variant">
                    Cross-validated audit
                  </p>
                </div>
                <div>
                  <p className="font-headline text-[18px] font-semibold text-deep-navy tabular-nums">
                    0% Guess
                  </p>
                  <p className="font-body text-[13px] text-light-on-surface-variant">
                    Evidence-only facts
                  </p>
                </div>
              </div>
            </div>

            {/* Real Three.js 3D Interactive Scene */}
            <div className="lg:col-span-6 relative">
              <div className="relative w-full min-h-[500px] flex items-center justify-center">
                <HeroDocument3D />
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: THE PROBLEM */}
        <section id="problem" className="reveal-section max-w-7xl mx-auto px-6 py-16">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <div className="max-w-2xl">
              <p className="font-label text-[12px] font-semibold text-primary-blue uppercase tracking-wider mb-1">
                The Clarity Gap
              </p>
              <h2 className="font-headline text-[28px] md:text-[40px] leading-[1.15] font-bold text-deep-navy">
                What Clients Say vs. What Engineering Needs
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setHighlightAmbiguities((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-soft-blue text-on-soft-blue font-label text-[14px] font-semibold hover:bg-primary-blue hover:text-on-primary-blue transition-colors self-start"
            >
              <Wand2 className="w-4 h-4" aria-hidden="true" />
              <span>
                {highlightAmbiguities ? "Clear Ambiguity Highlights" : "Highlight Hidden Ambiguities"}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left: Messy Client Message */}
            <article className="lg:col-span-5 bg-light-surface-lowest border border-border-subtle rounded-lg p-6 flex flex-col gap-4">
              <header className="flex items-center justify-between border-b border-border-subtle pb-4">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-danger-text" aria-hidden="true" />
                  <h3 className="font-title text-[16px] font-semibold text-deep-navy">
                    Raw Client Request
                  </h3>
                </div>
                <span className="font-mono text-[12px] text-danger-text bg-danger-soft px-2.5 py-1 rounded-full">
                  High Ambiguity
                </span>
              </header>
              <blockquote className="font-body text-[15px] leading-[24px] text-main-text bg-light-surface-low p-4 rounded border border-border-subtle">
                &ldquo;I need a{" "}
                <span
                  className={
                    highlightAmbiguities
                      ? "bg-warning-soft text-on-warning-soft font-medium px-1 rounded transition-colors"
                      : "px-1 rounded transition-colors"
                  }
                >
                  modern e-commerce website
                </span>{" "}
                <span
                  className={
                    highlightAmbiguities
                      ? "bg-warning-soft text-on-warning-soft font-medium px-1 rounded transition-colors"
                      : "px-1 rounded transition-colors"
                  }
                >
                  similar to Amazon
                </span>
                . Users should be able to log in, buy products with a{" "}
                <span
                  className={
                    highlightAmbiguities
                      ? "bg-warning-soft text-on-warning-soft font-medium px-1 rounded transition-colors"
                      : "px-1 rounded transition-colors"
                  }
                >
                  modern payment system
                </span>
                , and track orders. Make it{" "}
                <span
                  className={
                    highlightAmbiguities
                      ? "bg-warning-soft text-on-warning-soft font-medium px-1 rounded transition-colors"
                      : "px-1 rounded transition-colors"
                  }
                >
                  simple, attractive, and user-friendly
                </span>
                . Only admins can access reports, though every registered user should be able to
                download reports.&rdquo;
              </blockquote>
              <p className="font-body text-[13px] text-light-on-surface-variant">
                Sounds clear at first glance—yet hides 9 critical architectural unknowns and 1 direct
                contradiction.
              </p>
            </article>

            {/* Center Arrow */}
            <div className="lg:col-span-2 flex items-center justify-center">
              <div className="flex lg:flex-col items-center gap-2 px-4 py-2 rounded-full bg-soft-blue border border-border-subtle text-primary-blue">
                <ArrowRight className="w-5 h-5" aria-hidden="true" />
                <span className="font-label text-[12px] font-semibold">X-Ray Scan</span>
              </div>
            </div>

            {/* Right: Structured Breakdown */}
            <article className="lg:col-span-5 bg-light-surface-lowest border border-border-subtle rounded-lg p-6 flex flex-col gap-4">
              <header className="flex items-center justify-between border-b border-border-subtle pb-4">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-primary-blue" aria-hidden="true" />
                  <h3 className="font-title text-[16px] font-semibold text-deep-navy">
                    Structured BriefReady Output
                  </h3>
                </div>
                <span className="font-mono text-[12px] text-deep-navy bg-soft-blue px-2.5 py-1 rounded-full tabular-nums">
                  42% Complete
                </span>
              </header>
              <ul className="flex flex-col gap-2">
                <li className="flex items-start justify-between gap-4 p-2.5 rounded bg-success-soft">
                  <div>
                    <p className="font-title text-[14px] font-semibold text-on-success-soft">
                      Confirmed: User Login &amp; Order Tracking
                    </p>
                    <p className="font-body text-[13px] text-on-success-soft">
                      Explicitly stated in client message.
                    </p>
                  </div>
                  <span className="font-label text-[12px] font-semibold text-success-text shrink-0">
                    Fact
                  </span>
                </li>
                <li className="flex items-start justify-between gap-4 p-2.5 rounded bg-warning-soft">
                  <div>
                    <p className="font-title text-[14px] font-semibold text-on-warning-soft">
                      Unclear: &ldquo;Modern payment system&rdquo;
                    </p>
                    <p className="font-body text-[13px] text-on-warning-soft">
                      Gateway, currencies &amp; refunds unspecified.
                    </p>
                  </div>
                  <span className="font-label text-[12px] font-semibold text-warning-text shrink-0">
                    Clarify
                  </span>
                </li>
                <li className="flex items-start justify-between gap-4 p-2.5 rounded bg-danger-soft">
                  <div>
                    <p className="font-title text-[14px] font-semibold text-on-danger-soft">
                      Contradiction: Report Access Policy
                    </p>
                    <p className="font-body text-[13px] text-on-danger-soft">
                      &ldquo;Only admins&rdquo; conflicts with &ldquo;every registered user&rdquo;.
                    </p>
                  </div>
                  <span className="font-label text-[12px] font-semibold text-danger-text shrink-0">
                    Conflict
                  </span>
                </li>
              </ul>
            </article>
          </div>
        </section>

        {/* SECTION 3: HOW IT WORKS */}
        <section id="how-it-works" className="reveal-section bg-light-surface-lowest border-y border-border-subtle py-16">
          <div className="max-w-7xl mx-auto px-6">
            <div className="max-w-2xl mb-12">
              <p className="font-label text-[12px] font-semibold text-primary-blue uppercase tracking-wider mb-1">
                Intelligence Pipeline
              </p>
              <h2 className="font-headline text-[28px] md:text-[40px] font-bold text-deep-navy">
                Four Stages From Chaos to Signed Scope
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="bg-light-surface border border-border-subtle rounded-lg p-6 flex flex-col gap-2">
                <span className="font-mono text-[12px] text-primary-blue">01 — INPUT</span>
                <h3 className="font-headline text-[18px] font-semibold text-deep-navy">
                  Capture Raw Context
                </h3>
                <p className="font-body text-[15px] leading-[24px] text-light-on-surface-variant">
                  Paste an email, client conversation, project description, or upload TXT, PDF, or
                  DOCX files.
                </p>
              </div>
              <div className="bg-light-surface border border-border-subtle rounded-lg p-6 flex flex-col gap-2">
                <span className="font-mono text-[12px] text-primary-blue">02 — ANALYZE</span>
                <h3 className="font-headline text-[18px] font-semibold text-deep-navy">
                  Multi-Agent X-Ray
                </h3>
                <p className="font-body text-[15px] leading-[24px] text-light-on-surface-variant">
                  Six specialized agents examine the request, extract facts, and trace every claim
                  to source text.
                </p>
              </div>
              <div className="bg-light-surface border border-border-subtle rounded-lg p-6 flex flex-col gap-2">
                <span className="font-mono text-[12px] text-primary-blue">03 — CLARIFY</span>
                <h3 className="font-headline text-[18px] font-semibold text-deep-navy">
                  Resolve Unknowns
                </h3>
                <p className="font-body text-[15px] leading-[24px] text-light-on-surface-variant">
                  Surface missing details, contradictions, and prioritized questions via a shareable
                  client link.
                </p>
              </div>
              <div className="bg-light-surface border border-border-subtle rounded-lg p-6 flex flex-col gap-2">
                <span className="font-mono text-[12px] text-primary-blue">04 — GENERATE</span>
                <h3 className="font-headline text-[18px] font-semibold text-deep-navy">
                  Editable Brief &amp; Export
                </h3>
                <p className="font-body text-[15px] leading-[24px] text-light-on-surface-variant">
                  Produce an evidence-backed, versioned project brief with clear boundaries and PDF
                  export.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: CORE INTELLIGENCE */}
        <section id="engines" className="reveal-section max-w-7xl mx-auto px-6 py-16">
          <div className="max-w-2xl mb-12">
            <p className="font-label text-[12px] font-semibold text-primary-blue uppercase tracking-wider mb-1">
              Core Architecture
            </p>
            <h2 className="font-headline text-[28px] md:text-[40px] font-bold text-deep-navy">
              Four Engines Working in Concert
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <article className="bg-light-surface-lowest border border-border-subtle rounded-lg p-8 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <SearchCheck className="w-7 h-7 text-primary-blue" aria-hidden="true" />
                <span className="font-mono text-[12px] text-primary-blue bg-soft-blue px-2.5 py-1 rounded-full">
                  X-RAY ENGINE
                </span>
              </div>
              <h3 className="font-headline text-[24px] font-semibold text-deep-navy">
                Requirement X-Ray
              </h3>
              <p className="font-body text-[15px] leading-[24px] text-light-on-surface-variant">
                Separates every client statement into Confirmed, Unclear, Missing, and Contradictions
                with exact quoted evidence.
              </p>
            </article>

            <article className="bg-light-surface-lowest border border-border-subtle rounded-lg p-8 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <Cpu className="w-7 h-7 text-deep-navy" aria-hidden="true" />
                <span className="font-mono text-[12px] text-deep-navy bg-light-surface-low px-2.5 py-1 rounded-full">
                  MULTI-AGENT COUNCIL
                </span>
              </div>
              <h3 className="font-headline text-[24px] font-semibold text-deep-navy">
                6-Agent Validation
              </h3>
              <p className="font-body text-[15px] leading-[24px] text-light-on-surface-variant">
                Requirement, Ambiguity, Contradiction, Feasibility, Scope, and Quality agents
                cross-check every finding.
              </p>
            </article>

            <article className="bg-light-surface-lowest border border-border-subtle rounded-lg p-8 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <Shield className="w-7 h-7 text-warning-text" aria-hidden="true" />
                <span className="font-mono text-[12px] text-warning-text bg-warning-soft px-2.5 py-1 rounded-full">
                  SCOPESHIELD
                </span>
              </div>
              <h3 className="font-headline text-[24px] font-semibold text-deep-navy">
                Risk Intelligence
              </h3>
              <p className="font-body text-[15px] leading-[24px] text-light-on-surface-variant">
                Detects scope creep probability, missing acceptance criteria, integration
                dependencies, and timeline uncertainty.
              </p>
            </article>

            <article className="bg-light-surface-lowest border border-border-subtle rounded-lg p-8 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <SlidersHorizontal className="w-7 h-7 text-success-text" aria-hidden="true" />
                <span className="font-mono text-[12px] text-success-text bg-success-soft px-2.5 py-1 rounded-full">
                  WHAT-IF SIMULATOR
                </span>
              </div>
              <h3 className="font-headline text-[24px] font-semibold text-deep-navy">
                Scope Impact Modeling
              </h3>
              <p className="font-body text-[15px] leading-[24px] text-light-on-surface-variant">
                Compare baseline vs. expanded requirements to see estimated impact on complexity,
                testing, and delivery timeline.
              </p>
            </article>
          </div>
        </section>

        {/* SECTION 5: INTERACTIVE PRODUCT PREVIEW */}
        <section id="preview" className="reveal-section bg-light-surface-lowest border-y border-border-subtle py-16">
          <div className="max-w-7xl mx-auto px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
              <div>
                <p className="font-label text-[12px] font-semibold text-primary-blue uppercase tracking-wider mb-1">
                  Interactive Workspace Preview
                </p>
                <h2 className="font-headline text-[28px] md:text-[40px] font-bold text-deep-navy">
                  Inspect Real Evidence-Backed Findings
                </h2>
              </div>
              <Link
                href="/analyze"
                className="inline-flex items-center gap-1.5 font-label text-[14px] font-semibold text-primary-blue hover:text-deep-navy"
              >
                <span>Open Full Analysis Workspace</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="bg-light-surface border border-border-subtle rounded-xl overflow-hidden">
              {latestDetail ? (
                <>
                  <div className="bg-light-surface-lowest border-b border-border-subtle px-6 py-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <span className="font-title text-[16px] font-semibold text-deep-navy">
                        {latestDetail.project.name}
                      </span>
                      <span className="font-mono text-[12px] text-primary-blue bg-soft-blue px-2.5 py-1 rounded-full">
                        Completeness: {latestDetail.project.completeness_score}%
                      </span>
                    </div>
                    <div role="tablist" aria-label="X-Ray Categories" className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { key: "confirmed", label: `Confirmed (${reqsByClass("confirmed").length})` },
                          { key: "unclear", label: `Unclear (${reqsByClass("unclear").length})` },
                          { key: "missing", label: `Missing (${reqsByClass("missing").length})` },
                          { key: "contradictory", label: `Contradictions (${reqsByClass("contradictory").length})` },
                        ] as const
                      ).map((t) => (
                        <button
                          key={t.key}
                          type="button"
                          role="tab"
                          aria-selected={activePreviewTab === t.key}
                          onClick={() => setActivePreviewTab(t.key)}
                          className={
                            activePreviewTab === t.key
                              ? "px-3.5 py-1.5 rounded bg-primary-blue text-on-primary-blue font-label text-[12px] font-semibold"
                              : "px-3.5 py-1.5 rounded bg-light-surface-low text-muted-text font-label text-[12px] font-semibold hover:text-deep-navy"
                          }
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                    {previewItems.length === 0 ? (
                      <div className="md:col-span-2 text-center py-6 font-body text-[14px] text-light-on-surface-variant">
                        No items classified in this category for {latestDetail.project.name}.
                      </div>
                    ) : (
                      previewItems.slice(0, 4).map((item) => (
                        <article
                          key={item.id}
                          className="bg-light-surface-lowest border border-border-subtle rounded-lg p-6 flex flex-col gap-2"
                        >
                          <header className="flex items-start justify-between gap-2">
                            <h3 className="font-title text-[16px] font-semibold text-deep-navy">
                              {item.title}
                            </h3>
                            <span
                              className={`font-label text-[12px] font-semibold px-2.5 py-1 rounded-full ${
                                item.classification === "confirmed"
                                  ? "bg-success-soft text-on-success-soft"
                                  : item.classification === "unclear"
                                  ? "bg-warning-soft text-on-warning-soft"
                                  : "bg-danger-soft text-on-danger-soft"
                              }`}
                            >
                              {item.priority.toUpperCase()}
                            </span>
                          </header>
                          <p className="font-body text-[15px] text-main-text">{item.description}</p>
                          <div className="bg-light-surface-low border border-border-subtle rounded p-2.5">
                            <span className="font-mono text-[12px] text-muted-text">
                              Evidence:{" "}
                              {item.evidence?.[0]?.quote || item.clarification || "Not specified in source text"}
                            </span>
                          </div>
                        </article>
                      ))
                    )}
                  </div>
                </>
              ) : (
                <div className="p-10 text-center flex flex-col items-center gap-4">
                  <p className="font-title text-[16px] font-semibold text-deep-navy">
                    No analyzed projects in your workspace yet
                  </p>
                  <p className="font-body text-[14px] text-light-on-surface-variant max-w-lg">
                    Paste your client&rsquo;s email or upload a Photo/PDF in New Analysis to see live
                    Confirmed, Unclear, Missing, and Contradiction findings here.
                  </p>
                  <Link
                    href="/analyze"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-[14px] font-semibold hover:bg-deep-navy transition-colors"
                  >
                    <span>Analyze Your First Request</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* SECTION 6: TRUST & CONTROL */}
        <section className="reveal-section max-w-7xl mx-auto px-6 py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5">
              <p className="font-label text-[12px] font-semibold text-primary-blue uppercase tracking-wider mb-1">
                Built for Engineering Rigor
              </p>
              <h2 className="font-headline text-[28px] md:text-[40px] font-bold text-deep-navy mb-4">
                Never Build on Assumptions.
              </h2>
              <p className="font-body text-[15px] leading-[24px] text-light-on-surface-variant">
                BriefReady X never invents client intentions. Every requirement is linked to source
                evidence or explicitly marked as To Be Confirmed.
              </p>
            </div>
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-light-surface-lowest border border-border-subtle rounded-lg p-6">
                <h3 className="font-title text-[16px] font-semibold text-deep-navy mb-1">
                  Evidence-Backed Analysis
                </h3>
                <p className="font-body text-[13px] text-light-on-surface-variant">
                  Every extracted requirement quotes the exact client sentence it came from.
                </p>
              </div>
              <div className="bg-light-surface-lowest border border-border-subtle rounded-lg p-6">
                <h3 className="font-title text-[16px] font-semibold text-deep-navy mb-1">
                  No Fabricated Requirements
                </h3>
                <p className="font-body text-[13px] text-light-on-surface-variant">
                  Unstated items are flagged as Not Specified rather than silently guessed.
                </p>
              </div>
              <div className="bg-light-surface-lowest border border-border-subtle rounded-lg p-6">
                <h3 className="font-title text-[16px] font-semibold text-deep-navy mb-1">
                  Human-Controlled Editing
                </h3>
                <p className="font-body text-[13px] text-light-on-surface-variant">
                  Edit every section, priority, and clarification question with full version history.
                </p>
              </div>
              <div className="bg-light-surface-lowest border border-border-subtle rounded-lg p-6">
                <h3 className="font-title text-[16px] font-semibold text-deep-navy mb-1">
                  Transparent Uncertainty
                </h3>
                <p className="font-body text-[13px] text-light-on-surface-variant">
                  Explainable completeness scores and ScopeShield risk indicators.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 7: FINAL CTA */}
        <section className="reveal-section bg-deep-navy text-on-deep-navy py-16">
          <div className="max-w-4xl mx-auto px-6 text-center flex flex-col items-center gap-6">
            <h2 className="font-headline text-[28px] md:text-[40px] font-bold text-on-deep-navy">
              Stop guessing. Start building with clarity.
            </h2>
            <p className="font-body text-[18px] text-soft-blue max-w-xl">
              Turn unclear client conversations into clear, actionable project requirements before
              development begins.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/analyze"
                className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded bg-primary-blue text-on-primary-blue font-label text-[14px] font-semibold hover:bg-accent-cyan hover:text-on-accent-cyan transition-colors"
              >
                <span>Create Your First Brief</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-light-surface-lowest border-t border-border-subtle py-8">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="font-body text-[13px] text-light-on-surface-variant">
            BriefReady X &mdash; Understand Before You Build.
          </span>
          <div className="flex items-center gap-6">
            <Link
              href="/dashboard"
              className="font-label text-[12px] font-semibold text-muted-text hover:text-deep-navy"
            >
              Workspace
            </Link>
            <Link
              href="/analyze"
              className="font-label text-[12px] font-semibold text-muted-text hover:text-deep-navy"
            >
              X-Ray Analyzer
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
