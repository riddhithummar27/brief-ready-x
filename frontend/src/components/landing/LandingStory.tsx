"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BadgeCheck, Check, CircleAlert, CircleHelp, ClipboardCheck, FileCheck2, FileInput, FileSearch, GitBranch, Layers3, ListChecks, LockKeyhole, MessageSquareText, ScanLine, ShieldCheck, SlidersHorizontal, Sparkles, Target } from "lucide-react";
import { api } from "@/lib/api";
import type { ProjectDetail, RequirementClassification } from "@/types/brief";

const stages = [
  { icon: FileInput, step: "01", label: "Input", title: "Capture Raw Context", text: "Paste a client email, conversation or project description, or upload a supported document.", output: "Original request preserved" },
  { icon: ScanLine, step: "02", label: "Analyze", title: "Multi-Agent X-Ray", text: "Specialized analysis passes extract requirements, check source quotations and identify uncertainty.", output: "Classified requirements" },
  { icon: MessageSquareText, step: "03", label: "Clarify", title: "Resolve Unknowns", text: "Review conflicts and prioritized questions, then share a clarification link with your client.", output: "Decisions ready for review" },
  { icon: FileCheck2, step: "04", label: "Generate", title: "Editable Brief & Export", text: "Review the versioned brief, refine scope and export the documentation for your team.", output: "Shareable project brief" },
];

const engines = [
  { icon: ScanLine, tag: "X-RAY ENGINE", title: "Requirement X-Ray", text: "Classifies requirements as confirmed, unclear, missing or contradictory and checks available source quotations.", metric: "Source evidence", rows: ["Confirmed · User login", "Unclear · Payment method", "Conflict · Report access"] },
  { icon: Layers3, tag: "MULTI-AGENT COUNCIL", title: "6-Agent Validation", text: "Logical analysis roles review requirements, ambiguity, consistency, feasibility, scope and quality.", metric: "Analysis roles", rows: ["Requirement analysis", "Consistency review", "Quality validation"] },
  { icon: ShieldCheck, tag: "SCOPESHIELD", title: "Risk Intelligence", text: "Highlights scope risks, dependencies and unresolved decisions for review before development.", metric: "Risk review", rows: ["Integration dependencies", "Timeline uncertainty", "Scope expansion"] },
  { icon: SlidersHorizontal, tag: "WHAT-IF SIMULATOR", title: "Scope Impact Modeling", text: "Compare a proposed change with the baseline and inspect estimated effects on requirements and delivery.", metric: "Impact preview", rows: ["Baseline requirements", "Affected workflows", "Estimated effort"] },
];

const safeguards = [
  { icon: FileSearch, title: "Evidence-Backed Analysis", text: "Inspect source quotations and verification notes alongside requirements." },
  { icon: CircleHelp, title: "Explicit Unknowns", text: "Missing decisions remain visible for client clarification." },
  { icon: ClipboardCheck, title: "Human-Controlled Editing", text: "Review requirements, edit briefs and compare saved versions." },
  { icon: Target, title: "Transparent Uncertainty", text: "Explore completeness breakdowns and the risks behind each finding." },
];

const sample = [
  { key: "confirmed" as const, label: "Confirmed", title: "User Login & Order Tracking", quote: "Users should be able to log in, buy products with a modern payment system, and track orders.", detail: "Explicit capabilities in the client request." },
  { key: "unclear" as const, label: "Unclear", title: "Modern payment system", quote: "modern payment system", detail: "The payment method and provider need clarification." },
  { key: "missing" as const, label: "Missing", title: "Refund policy", quote: "", detail: "The request does not specify the refund rules." },
  { key: "contradictory" as const, label: "Contradictions", title: "Report access policy", quote: "Only admins can access reports, though every registered user should be able to download reports.", detail: "The two access rules need a decision." },
];

function useSectionMotion() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || !("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("br-in-view");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    root.querySelectorAll("[data-br-reveal]").forEach((el) => observer.observe(el));
    root.classList.add("br-reveal-ready");
    return () => { observer.disconnect(); root.classList.remove("br-reveal-ready"); };
  }, []);
  return ref;
}

export function LandingStory() {
  const ref = useSectionMotion();
  const router = useRouter();
  const [highlight, setHighlight] = useState(false);
  const [stage, setStage] = useState(0);
  const [engine, setEngine] = useState(0);
  const [category, setCategory] = useState<RequirementClassification>("confirmed");
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function loadSample(open = false) {
    setBusy(true);
    setError("");
    try {
      const detail = project || await api.loadDemoProject();
      setProject(detail);
      if (open) router.push("/projects/" + detail.project.id);
    } catch {
      setError("The sample could not be loaded. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  const selectedStage = stages[stage];
  const selectedEngine = engines[engine];
  const items = project ? project.requirements.filter((r) => r.classification === category) : sample.filter((r) => r.key === category);
  const categories = sample.map((s) => s.key);

  return (
    <section ref={ref} className="br-story">
      <section id="problem" className="br-story-section">
        <div className="br-story-heading" data-br-reveal>
          <div><div className="br-kicker"><CircleHelp size={16} /> The clarity gap</div>
          <h2>What Clients Say vs. What Engineering Needs</h2></div>
          <button className="br-outline-button" type="button" aria-pressed={highlight} onClick={() => setHighlight(!highlight)}>
            <Sparkles size={16} /> {highlight ? "Clear Highlights" : "Highlight Hidden Ambiguities"}
          </button>
        </div>
        <div className="br-gap-grid">
          <article className="br-story-card br-raw-card" data-br-reveal>
            <div className="br-card-heading"><span><FileInput size={18} /> Raw Client Request</span><b className="br-chip amber">High ambiguity</b></div>
            <blockquote>
              “I need a <mark className={highlight ? "amber" : ""}>modern e-commerce website similar to Amazon</mark>. Users should be able to <mark className={highlight ? "mint" : ""}>log in</mark>, buy products with a <mark className={highlight ? "amber" : ""}>modern payment system</mark>, and track orders. Make it simple, attractive, and user-friendly. <mark className={highlight ? "rose" : ""}>Only admins can access reports, though every registered user should be able to download reports.</mark>”
            </blockquote>
            <p className="br-card-note">An apparently clear request can still hide open decisions and conflicting access rules.</p>
          </article>
          <article className="br-story-card" data-br-reveal>
            <div className="br-card-heading"><span><ScanLine size={18} /> Structured BriefReady Output</span><b className="br-chip blue">X-Ray scan</b></div>
            <div className="br-finding-list">
              {sample.filter((s) => s.key !== "missing").map((s) => (
                <div className={"br-finding " + (s.key === "confirmed" ? "mint" : s.key === "unclear" ? "amber" : "rose")} key={s.key}>
                  <span className="br-finding-icon">{s.key === "confirmed" ? <Check size={16} /> : s.key === "unclear" ? <CircleHelp size={16} /> : <CircleAlert size={16} />}</span>
                  <div><strong>{s.title}</strong><p>{s.detail}</p></div>
                  <b>{s.label}</b>
                </div>
              ))}
            </div>
          </article>
        </div>
      </section>

      <section id="workflow" className="br-story-section br-tinted-section">
        <div className="br-story-heading" data-br-reveal><div>
          <div className="br-kicker"><GitBranch size={16} /> How it works</div>
          <h2>Four Stages From Chaos to Signed Scope</h2>
        </div></div>
        <div className="br-stage-grid" role="group" aria-label="Explore workflow stages">
          {stages.map(({ icon: Icon, step, label, title }, i) => (
            <button type="button" key={step} className={"br-stage " + (stage === i ? "selected" : "")} aria-pressed={stage === i} onClick={() => setStage(i)}>
              <span className="br-stage-number">{step} — {label.toUpperCase()}</span>
              <span className="br-stage-icon"><Icon size={23} /></span>
              <strong>{title}</strong>
            </button>
          ))}
        </div>
        <div className="br-stage-detail" key={stage}><p>{selectedStage.text}</p><span><BadgeCheck size={16} /> {selectedStage.output}</span></div>
      </section>

      <section id="intelligence" className="br-story-section">
        <div className="br-story-heading" data-br-reveal><div>
          <div className="br-kicker"><Layers3 size={16} /> Core architecture</div>
          <h2>Four Engines Working in Concert</h2>
        </div></div>
        <div className="br-engine-layout">
          <div className="br-engine-list" role="group" aria-label="Select an engine">
            {engines.map(({ icon: Icon, tag, title }, i) => (
              <button type="button" key={tag} className={"br-engine-option " + (engine === i ? "selected" : "")} aria-pressed={engine === i} onClick={() => setEngine(i)}>
                <span className="br-card-icon"><Icon size={20} /></span>
                <span><small>{tag}</small><strong>{title}</strong></span><ArrowRight size={16} />
              </button>
            ))}
          </div>
          <article className="br-engine-visual" key={engine}>
            <div className="br-engine-orbit" aria-hidden="true"><span><selectedEngine.icon size={36} /></span></div>
            <div><div className="br-kicker">{selectedEngine.tag}</div><h3>{selectedEngine.title}</h3><p>{selectedEngine.text}</p>
              <div className="br-engine-rows">{selectedEngine.rows.map((row) => <span key={row}><Check size={14} /> {row}</span>)}</div>
            </div>
          </article>
        </div>
      </section>

      <section id="preview" className="br-story-section br-tinted-section">
        <div className="br-story-heading" data-br-reveal><div>
          <div className="br-kicker"><FileSearch size={16} /> Workspace preview</div>
          <h2>Inspect Evidence-Backed Findings</h2>
        </div>
          <button type="button" className="br-outline-button" disabled={busy} onClick={() => loadSample(true)}>Open Full Analysis Workspace <ArrowRight size={16} /></button>
        </div>
        <div className="br-workbench">
          <div className="br-workbench-top">
            <div><small>{project ? "LOADED DEMO PROJECT" : "ILLUSTRATIVE EXAMPLE"}</small><h3>{project ? project.project.name : "E-commerce website"}</h3></div>
            {project ? <span className="br-chip blue">{project.project.completeness_score}% complete</span> :
              <button type="button" className="br-outline-button" disabled={busy} onClick={() => loadSample()}>{busy ? "Loading…" : "Load demo data"}</button>}
          </div>
          {error && <p className="br-error" role="alert">{error}</p>}
          <div className="br-tabs" role="group" aria-label="Requirement categories">
            {categories.map((key, i) => <button type="button" key={key} aria-pressed={category === key} onClick={() => setCategory(key)}>
              {sample[i].label} ({project ? project.requirements.filter((r) => r.classification === key).length : 1})
            </button>)}
          </div>
          <div className="br-workbench-results">
            {items.length ? items.map((item, i) => (
              <article className="br-preview-result" key={i}>
                <span className={"br-chip " + (category === "confirmed" ? "mint" : category === "unclear" ? "amber" : "rose")}>{sample.find((s) => s.key === category)?.label}</span>
                <h4>{item.title}</h4>
                {"quote" in item ? <>
                  {item.quote && <blockquote>“{item.quote}”</blockquote>}<p>{item.detail}</p>
                </> : <>
                  <p>{item.description}</p>
                  {item.evidence.filter((e) => e.verified_in_source && e.start_offset != null).slice(0, 2).map((e, n) => <blockquote key={n}>“{e.quote}”</blockquote>)}
                </>}
              </article>
            )) : <p>No findings in this category for the loaded project.</p>}
          </div>
        </div>
      </section>

      <section id="rigor" className="br-story-section">
        <div className="br-story-heading" data-br-reveal><div>
          <div className="br-kicker"><LockKeyhole size={16} /> Engineering rigor</div>
          <h2>Never Build on Assumptions.</h2>
        </div><p>Review source-linked findings and explicitly track decisions that still need confirmation.</p></div>
        <div className="br-rigor-grid">
          {safeguards.map(({ icon: Icon, title, text }) => <article className="br-story-card" key={title} data-br-reveal>
            <span className="br-card-icon"><Icon size={21} /></span><h3>{title}</h3><p>{text}</p>
          </article>)}
        </div>
      </section>
      <section className="br-final-cta">
        <div><div className="br-kicker"><ListChecks size={16} /> Your next brief</div>
          <h2>Stop guessing. Start building with clarity.</h2>
          <p>Turn a client request into an actionable project brief.</p>
        </div>
        <Link href="/analyze" className="br-primary">Create Your First Brief <ArrowRight size={18} /></Link>
      </section>
    </section>
  );
}
