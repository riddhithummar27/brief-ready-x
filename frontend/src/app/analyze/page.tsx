"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  FileText,
  Network,
  ScanText,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { api } from "@/lib/api";
import { DEMO_SCENARIOS_FALLBACK } from "@/lib/demoScenarios";
import { useBriefStore } from "@/store/useBriefStore";

const CATEGORIES = [
  "Web Application",
  "E-Commerce & Marketplace",
  "SaaS Web Application",
  "Mobile Application",
  "FinTech & Payments",
  "Healthcare",
  "AI & Data Platform",
  "Internal Enterprise Tool",
];

const COUNCIL_AGENTS = [
  {
    id: 1,
    name: "Agent 1 — Requirement Analyst",
    role: "Extracts explicit functional & non-functional requirements",
  },
  {
    id: 2,
    name: "Agent 2 — Ambiguity Detector",
    role: "Flags vague adjectives & underspecified integrations",
  },
  {
    id: 3,
    name: "Agent 3 — Contradiction Auditor",
    role: "Cross-checks role & access conflicts",
  },
  {
    id: 4,
    name: "Agent 4 — Technical Feasibility",
    role: "Evaluates dependencies & failure modes",
  },
  {
    id: 5,
    name: "Agent 5 — Scope & Risk Analyst",
    role: "Detects scope creep & missing constraints",
  },
  {
    id: 6,
    name: "Agent 6 — Quality Validator",
    role: "Verifies every claim is evidence-backed",
  },
];

const SCAN_STATUS_STEPS = [
  "Agent 1: Extracting explicit functional & non-functional requirements...",
  "Agent 2: Flagging vague adjectives & underspecified integrations...",
  "Agent 3: Auditing role & access contradictions...",
  "Agent 4: Evaluating technical feasibility & dependencies...",
  "Agent 5: Detecting scope creep & missing constraints...",
  "Agent 6: Validating source evidence & assembling final brief...",
];

function validateRequirementInput(text: string): string | null {
  const cleaned = text.trim();
  const nonSpace = cleaned.replace(/\s+/g, "");
  if (nonSpace.length < 10) {
    return "Enter valid details — please paste at least 15 characters describing what needs to be built.";
  }
  const letters = nonSpace.replace(/[0-9!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]/g, "").split("");
  if (letters.length / Math.max(nonSpace.length, 1) < 0.45) {
    return "Enter valid details — please describe actual project requirements instead of symbols or numbers only.";
  }
  if (/(.)\1{3,}/i.test(cleaned)) {
    return "Enter valid details — repeated character gibberish is not a valid project requirement.";
  }
  const words = cleaned
    .split(/\s+/)
    .map((w) => w.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, ""))
    .filter((w) => w.replace(/[0-9!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]/g, "").length >= 2);
  const uniqueWords = new Set(words.map((w) => w.toLowerCase()));
  if (words.length < 3 || uniqueWords.size < 3) {
    return "Enter valid details — please enter at least a few real words describing your project.";
  }
  const asciiLettersList = letters.filter((ch) => /[A-Za-z]/.test(ch));
  const asciiLetters = asciiLettersList.length;
  if (asciiLetters / Math.max(letters.length, 1) > 0.7) {
    const trueVowels = asciiLettersList.filter((ch) => /[aeiou]/i.test(ch)).length;
    if (asciiLetters >= 12 && trueVowels / asciiLetters < 0.18) {
      return "Enter valid details — please provide meaningful project requirements instead of random characters.";
    }
    if (/[bcdfghjklmnpqrstvwxz]{6,}/i.test(cleaned)) {
      return "Enter valid details — please provide meaningful project requirements instead of random characters.";
    }
    const longAsciiWords = words.filter(
      (w) => w.length >= 4 && /^[A-Za-z]+$/.test(w) && w !== w.toUpperCase()
    );
    if (longAsciiWords.length > 0) {
      const vowelless = longAsciiWords.filter((w) => !/[aeiouy]/i.test(w)).length;
      if (vowelless / longAsciiWords.length >= 0.5) {
        return "Enter valid details — please provide clear, meaningful project requirements.";
      }
    }
  }
  return null;
}

export default function NewAnalysisPage() {
  const router = useRouter();
  const { setActiveProjectId, pushToast } = useBriefStore();

  const [projectName, setProjectName] = useState("");
  const [category, setCategory] = useState("Web Application");
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [requestText, setRequestText] = useState("");
  const [additionalContext, setAdditionalContext] = useState("");
  const [analysisDepth, setAnalysisDepth] = useState<"rapid" | "standard" | "deep">("standard");
  const [file, setFile] = useState<File | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [activeAgentIdx, setActiveAgentIdx] = useState(0);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const { data: templateData } = useQuery({
    queryKey: ["project-templates"],
    queryFn: api.listProjectTemplates,
  });
  const { data: scenarioData } = useQuery({
    queryKey: ["demo-scenarios"],
    queryFn: api.listDemoScenarios,
  });
  const scenarios = scenarioData?.scenarios?.length ? scenarioData.scenarios : DEMO_SCENARIOS_FALLBACK;
  const selectedTemplate = templateData?.templates.find((template) => template.id === selectedTemplateId);

  const applyScenario = (scenarioId: string) => {
    const match = scenarios.find((s) => s.id === scenarioId);
    if (!match) return;
    setProjectName(match.project_name);
    setCategory(match.category);
    setRequestText(match.raw_request);
    setAdditionalContext(match.additional_context);
    setFile(null);
    setErrorBanner(null);
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const scId = new URLSearchParams(window.location.search).get("scenario");
    if (!scId) return;
    const match = scenarios.find((s) => s.id === scId);
    if (match) {
      setProjectName(match.project_name);
      setCategory(match.category);
      setRequestText(match.raw_request);
      setAdditionalContext(match.additional_context);
      setFile(null);
      setErrorBanner(null);
    }
  }, [scenarios]);

  useEffect(() => {
    if (!isAnalyzing) return;
    setActiveAgentIdx(0);
    const interval = setInterval(() => {
      setActiveAgentIdx((prev) =>
        prev < COUNCIL_AGENTS.length - 1 ? prev + 1 : prev
      );
    }, 1500);
    return () => clearInterval(interval);
  }, [isAnalyzing]);

  const handleFilePick = (picked: File | null) => {
    if (!picked) return;
    const lower = picked.name.toLowerCase();
    const ok =
      lower.endsWith(".pdf") ||
      lower.endsWith(".docx") ||
      lower.endsWith(".txt") ||
      lower.endsWith(".md") ||
      lower.endsWith(".png") ||
      lower.endsWith(".jpg") ||
      lower.endsWith(".jpeg") ||
      lower.endsWith(".webp");
    if (!ok) {
      pushToast({
        title: "Unsupported file type",
        description: "Please upload a Photo (PNG/JPG/WEBP), PDF, DOCX, TXT, or MD file.",
        variant: "error",
      });
      return;
    }
    if (picked.size > 10 * 1024 * 1024) {
      pushToast({
        title: "File too large",
        description: "Maximum upload size is 10 MB.",
        variant: "error",
      });
      return;
    }
    setFile(picked);
    if (!projectName.trim()) {
      const derived = picked.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
      if (derived.length >= 2) setProjectName(derived.slice(0, 80));
    }
    if (lower.endsWith(".txt") || lower.endsWith(".md")) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const content = String(ev.target?.result || "");
        if (content.trim()) setRequestText(content);
      };
      reader.readAsText(picked);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);

    if (projectName.trim().length < 2) {
      setErrorBanner("Enter valid details — please enter a valid project name (at least 2 characters).");
      return;
    }
    if (!file) {
      if (requestText.length > 80_000) {
        setErrorBanner(
          "Enter valid details — request text exceeds the 80,000-character maximum limit."
        );
        return;
      }
      if (requestText.trim().length < 15) {
        setErrorBanner(
          "Enter valid details — please paste a client project request (min 15 chars) or upload a Photo, PDF, DOCX, or TXT document."
        );
        return;
      }
      const validationMsg = validateRequirementInput(requestText);
      if (validationMsg) {
        setErrorBanner(validationMsg);
        return;
      }
    }

    setIsAnalyzing(true);
    try {
      const detail = await api.analyzeProject({
        projectName: projectName.trim(),
        projectCategory: category,
        requestText: requestText.trim(),
        additionalContext: additionalContext.trim(),
        analysisDepth,
        file,
      });
      setActiveProjectId(detail.project.id);
      pushToast({
        title: "Analysis complete",
        description: `Generated evidence-backed brief for ${detail.project.name}. You can now send missing details to your client via Send Mail.`,
        variant: "success",
      });
      router.push(`/projects/${detail.project.id}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "AI analysis request failed.";
      setErrorBanner(msg);
      setIsAnalyzing(false);
    }
  };

  return (
    <AppShell>
      <div className="flex flex-col gap-8">
        {/* Header */}
        <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-[#E2E6F0] dark:border-[#232F4F]">
          <div>
            <p className="text-xs font-semibold text-[#315EF5] uppercase tracking-wider mb-1">
              New Requirement Analysis
            </p>
            <h1 className="font-headline font-bold text-3xl text-[#172443] dark:text-white tracking-tight">
              Let&rsquo;s understand what needs to be built.
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            <Link
              href="/scenarios"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#315EF5] bg-[#EAF0FF] dark:bg-[#23335A] dark:text-[#58C8E8] px-3 py-1.5 rounded-lg hover:bg-[#315EF5] hover:text-white transition"
            >
              <Sparkles className="w-3.5 h-3.5" /> Demo Scenarios
            </Link>
            <span className="font-mono text-xs text-[#555F72] dark:text-[#A1ABC2] bg-white dark:bg-[#172443] border border-[#E2E6F0] dark:border-[#3A4667] px-3 py-1.5 rounded-lg">
              Evidence-Only Live AI Pipeline
            </span>
          </div>
        </header>

        {/* Quick Judge Demo Scenarios Loader */}
        <section className="rounded-2xl border border-[#E2E6F0] dark:border-[#232F4F] bg-white dark:bg-[#172443] p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#315EF5]" />
              <span className="text-xs font-bold text-[#172443] dark:text-white">
                Load a Realistic Judge Scenario (Runs Real Groq Analysis)
              </span>
            </div>
            <Link href="/scenarios" className="text-xs font-semibold text-[#315EF5] hover:underline">
              View full details &rarr;
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {scenarios.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => applyScenario(sc.id)}
                className="text-left rounded-xl border border-[#E2E6F0] dark:border-[#3A4667] bg-[#F7F8FA] dark:bg-[#1D2A4A] hover:border-[#315EF5] p-3 transition flex flex-col gap-1"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-[10px] font-bold text-[#315EF5] dark:text-[#58C8E8]">
                    SCENARIO {sc.number}
                  </span>
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white dark:bg-[#172443] text-[#555F72] dark:text-[#A1ABC2]">
                    {sc.difficulty}
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#172443] dark:text-white line-clamp-1">
                  {sc.title}
                </p>
                <span className="text-[11px] font-semibold text-[#315EF5]">Load Scenario &rarr;</span>
              </button>
            ))}
          </div>
        </section>

        {/* Error Notice */}
        {errorBanner && (
          <div className="rounded-xl border border-[#E45D68] bg-[#FFEDEC] p-4 flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-[#AA3240] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-[#AA3240]">Analysis Service Notice</p>
              <p className="text-xs text-[#20283A]">{errorBanner}</p>
            </div>
          </div>
        )}

        {/* Input & Scanning Workspace */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 bg-white dark:bg-[#172443] border border-[#E2E6F0] dark:border-[#232F4F] rounded-2xl p-6 flex flex-col gap-4 relative overflow-hidden"
          >
            {/* Scanning Beam Overlay (shown during real AI pipeline run) */}
            {isAnalyzing && (
              <div
                id="scan-overlay"
                className="absolute inset-0 bg-white/90 dark:bg-[#172443]/95 z-20 flex flex-col items-center justify-center p-6"
              >
                <div className="scanning-beam absolute top-0 left-0 right-0 h-1 bg-[#58C8E8]" />
                <div className="bg-white dark:bg-[#1D2A4A] border border-[#E2E6F0] dark:border-[#3A4667] rounded-xl p-6 max-w-sm w-full text-center flex flex-col items-center gap-2 shadow-sm">
                  <ScanText className="w-8 h-8 text-[#315EF5]" />
                  <p className="font-semibold text-base text-[#172443] dark:text-white">
                    Running 6-Agent X-Ray Pipeline...
                  </p>
                  <p id="scan-status-text" className="text-[13px] text-[#555F72] dark:text-[#A1ABC2]">
                    {SCAN_STATUS_STEPS[activeAgentIdx]}
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[#172443] dark:text-white">Project Name</span>
                <input
                  id="project-name-input"
                  type="text"
                  required
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="Enter your project name..."
                  className="w-full rounded-lg border border-[#C4C5D8] dark:border-[#3A4667] bg-white dark:bg-[#1D2A4A] px-3.5 py-2 text-sm text-[#20283A] dark:text-white focus:border-[#315EF5] focus:ring-2 focus:ring-[#315EF5]/30 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[#172443] dark:text-white">Project Category</span>
                <select
                  id="project-category-input"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-[#C4C5D8] dark:border-[#3A4667] bg-white dark:bg-[#1D2A4A] px-3.5 py-2 text-sm text-[#20283A] dark:text-white focus:border-[#315EF5] focus:ring-2 focus:ring-[#315EF5]/30 focus:outline-none"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="rounded-xl border border-[#E2E6F0] dark:border-[#3A4667] bg-[#F7F8FA] dark:bg-[#1D2A4A] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#172443] dark:text-white">Start with a project template</p>
                  <p className="text-[11px] text-[#798398]">A discovery checklist only; it does not add assumptions to the client brief.</p>
                </div>
                <select value={selectedTemplateId} onChange={(e) => {
                  const id = e.target.value;
                  setSelectedTemplateId(id);
                  const template = templateData?.templates.find((item) => item.id === id);
                  if (template) setCategory(template.category);
                }} className="rounded-lg border border-[#C4C5D8] dark:border-[#3A4667] bg-white dark:bg-[#172443] px-3 py-2 text-xs text-[#20283A] dark:text-white">
                  <option value="">Choose a template (optional)</option>
                  {(templateData?.templates || []).map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
                </select>
              </div>
              {selectedTemplate && <div className="space-y-2">
                <p className="text-xs text-[#555F72] dark:text-[#A1ABC2]">{selectedTemplate.description}</p>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-[#555F72] dark:text-[#A1ABC2]">
                  {selectedTemplate.clarification_focus.map((focus) => <li key={focus} className="before:content-['•'] before:mr-1.5 before:text-[#315EF5]">{focus}</li>)}
                </ul>
              </div>}
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#172443] dark:text-white">
                  Raw Client Requirement / Email / Notes
                </span>
                <label className="cursor-pointer inline-flex items-center gap-1 text-xs font-semibold text-[#315EF5] hover:text-[#172443] dark:hover:text-[#58C8E8]">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Photo / PDF / DOCX</span>
                  <input
                    id="file-upload-input"
                    type="file"
                    accept=".pdf,.docx,.txt,.md,.png,.jpg,.jpeg,.webp"
                    className="hidden"
                    onChange={(e) => handleFilePick(e.target.files?.[0] || null)}
                  />
                </label>
              </div>
              <textarea
                id="requirement-textarea"
                rows={7}
                value={requestText}
                onChange={(e) => setRequestText(e.target.value)}
                placeholder="Paste your client's actual message, email, or upload a Photo/PDF above..."
                className="w-full rounded-lg border border-[#C4C5D8] dark:border-[#3A4667] bg-[#F1F4FA] dark:bg-[#1D2A4A] p-3.5 text-sm text-[#20283A] dark:text-white placeholder:text-[#798398] focus:border-[#315EF5] focus:bg-white dark:focus:bg-[#172443] focus:ring-2 focus:ring-[#315EF5]/30 focus:outline-none"
              />
            </div>

            {file && (
              <div className="flex items-center justify-between rounded-lg bg-[#E6F7F1] border border-[#20A779]/40 px-3.5 py-2 text-xs">
                <div className="flex items-center gap-2.5 font-semibold text-[#003826] min-w-0">
                  <FileText className="w-4 h-4 text-[#006C4C] shrink-0" />
                  <div className="min-w-0">
                    <p className="truncate">
                      {file.name} ({(file.size / 1024).toFixed(1)} KB)
                    </p>
                    <p className="text-[11px] font-normal text-[#006C4C]">
                      {/\.(png|jpg|jpeg|webp)$/i.test(file.name)
                        ? "Photo Vision AI will scan text & UI elements on submit."
                        : "Server-side PDF/Document text & OCR scanner ready."}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setFile(null)}
                  className="text-[#003826] hover:text-[#AA3240] shrink-0"
                  aria-label="Remove file"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="sm:col-span-2 flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-[#555F72] dark:text-[#A1ABC2]">
                  Optional Context (Budget, deadline, stack constraints)
                </span>
                <input
                  type="text"
                  value={additionalContext}
                  onChange={(e) => setAdditionalContext(e.target.value)}
                  placeholder="Optional internal notes..."
                  className="w-full rounded-lg border border-[#E2E6F0] dark:border-[#3A4667] bg-[#F7F8FA] dark:bg-[#1D2A4A] px-3 py-1.5 text-xs text-[#20283A] dark:text-white focus:border-[#315EF5] focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-[#555F72] dark:text-[#A1ABC2]">
                  Analysis Depth
                </span>
                <select
                  value={analysisDepth}
                  onChange={(e) => setAnalysisDepth(e.target.value as "rapid" | "standard" | "deep")}
                  className="w-full rounded-lg border border-[#E2E6F0] dark:border-[#3A4667] bg-[#F7F8FA] dark:bg-[#1D2A4A] px-3 py-1.5 text-xs font-semibold text-[#172443] dark:text-white focus:border-[#315EF5] focus:outline-none"
                >
                  <option value="rapid">Rapid Audit</option>
                  <option value="standard">Standard Intelligence</option>
                  <option value="deep">Deep Architecture</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E6F0] dark:border-[#232F4F]">
              <span className="text-[13px] text-[#555F72] dark:text-[#A1ABC2]">
                Original text is preserved verbatim for evidence tracing.
              </span>
              <button
                id="analyze-btn"
                type="submit"
                disabled={isAnalyzing}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#315EF5] text-white text-sm font-semibold hover:bg-[#172443] disabled:opacity-60 transition-colors"
              >
                <ScanText className="w-4 h-4" />
                <span>{isAnalyzing ? "Analyzing..." : "Analyze Requirements"}</span>
              </button>
            </div>
          </form>

          {/* Multi-Agent Council Panel */}
          <aside className="lg:col-span-5 bg-white dark:bg-[#172443] border border-[#E2E6F0] dark:border-[#232F4F] rounded-2xl p-6 flex flex-col gap-4">
            <header className="flex items-center justify-between border-b border-[#E2E6F0] dark:border-[#232F4F] pb-3">
              <div className="flex items-center gap-2">
                <Network className="w-4 h-4 text-[#315EF5]" />
                <h2 className="font-semibold text-base text-[#172443] dark:text-white">
                  Multi-Agent Council
                </h2>
              </div>
              <span className="font-mono text-xs bg-[#EAF0FF] text-[#172443] dark:bg-[#23335A] dark:text-white px-2.5 py-1 rounded-full">
                {isAnalyzing ? "Running" : "Standby"}
              </span>
            </header>

            <ul id="agent-council-list" className="flex flex-col gap-2.5">
              {COUNCIL_AGENTS.map((a, idx) => {
                const status = !isAnalyzing
                  ? "Ready"
                  : idx < activeAgentIdx
                    ? "Done"
                    : idx === activeAgentIdx
                      ? "Running"
                      : "Queued";

                const badgeClasses =
                  status === "Done"
                    ? "bg-[#E6F7F1] text-[#006C4C] border border-[#20A779]/30 dark:bg-[#20A779]/20 dark:text-[#6EE7B7]"
                    : status === "Running"
                      ? "bg-[#EAF0FF] text-[#315EF5] border border-[#315EF5]/30 dark:bg-[#315EF5]/20 dark:text-[#93C5FD]"
                      : status === "Queued"
                        ? "bg-[#FFF5E5] text-[#462A00] border border-[#E9A23B]/30 dark:bg-[#E9A23B]/20 dark:text-[#FCD34D]"
                        : "bg-white dark:bg-[#172443] border border-[#E2E6F0] dark:border-[#3A4667] text-[#555F72] dark:text-[#A1ABC2]";

                const rowBorder =
                  status === "Done"
                    ? "border-[#20A779]/40"
                    : status === "Running"
                      ? "border-[#315EF5]/50"
                      : "border-[#E2E6F0] dark:border-[#3A4667]";

                return (
                  <li
                    key={a.id}
                    data-agent-status={status.toLowerCase()}
                    className={`flex items-start justify-between gap-3 p-3 rounded-lg bg-[#F1F4FA] dark:bg-[#1D2A4A] border transition-colors ${rowBorder}`}
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#172443] dark:text-white">{a.name}</p>
                      <p className="text-[13px] text-[#555F72] dark:text-[#A1ABC2]">{a.role}</p>
                    </div>
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full shrink-0 ${badgeClasses}`}
                    >
                      {status}
                    </span>
                  </li>
                );
              })}
            </ul>
          </aside>
        </section>
      </div>
    </AppShell>
  );
}
