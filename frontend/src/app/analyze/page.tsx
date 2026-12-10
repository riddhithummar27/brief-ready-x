"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Copy,
  FileText,
  Network,
  ScanText,
  Sparkles,
  Upload,
  X,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { useBriefStore } from "@/store/useBriefStore";

const EXAMPLE_ECOM_TEXT =
  "I need a modern e-commerce website where users can buy products. It should have login, payment, an admin panel, and order tracking. Make it simple, attractive, and user-friendly. Only administrators can access reports, though every registered user should be able to download reports.";

const EXAMPLE_CHAT_TEXT =
  "Build an app where users can communicate in real time. Users should be able to log in, create channels, and share files. Make it fast and modern.";

const EXAMPLE_RELAY_TEXT = `Hi team, we need to build a B2B SaaS client onboarding portal called RelayDesk.
Clients should log in via magic link or Google SSO, upload onboarding documents, and track task milestones in real time.
Account managers must approve every submitted document before the client can move to the next onboarding step.
At the same time, onboarding workflows should automatically advance immediately after upload without waiting for staff review so clients never get blocked.
We also need automated email notifications, Slack alerts for urgent blockers, and a reporting dashboard for leadership.
Please make it enterprise-grade, GDPR compliant, and ready in 6 weeks.`;

const CATEGORIES = [
  "E-Commerce & Marketplace",
  "SaaS Web Application",
  "Web Application",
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
  "Agent 1 & 2: Extracting explicit requirements & vague phrases...",
  "Agent 3 & 4: Auditing contradictions & technical feasibility...",
  "Agent 5 & 6: Scoring completeness & verifying source evidence...",
];

type FindingType = "confirmed" | "unclear" | "missing" | "contradiction";

interface PreScanFinding {
  type: FindingType;
  title: string;
  category: string;
  confidence: string;
  severity: string;
  evidence: string;
  desc: string;
  clarification: string;
}

interface PreScanQuestion {
  priority: "Critical" | "Important";
  q: string;
  why: string;
  related: string;
}

function runClientPreScan(raw: string): {
  findings: PreScanFinding[];
  questions: PreScanQuestion[];
  score: number;
} {
  const text = (raw || "").trim();
  const lower = text.toLowerCase();
  const findings: PreScanFinding[] = [];
  const questions: PreScanQuestion[] = [];

  if (!text) {
    return { findings, questions, score: 0 };
  }

  const confirmedPatterns = [
    { re: /(log\s?in|sign\s?in|authentication|sso|magic link|register)/i, title: "User Authentication", cat: "Functional" },
    { re: /(buy products|checkout|cart|purchase)/i, title: "Product Purchase Flow", cat: "Functional" },
    { re: /(admin panel|administrator|account manager|dashboard)/i, title: "Admin / Staff Control Panel", cat: "Roles" },
    { re: /(order tracking|track orders|delivery|task milestones)/i, title: "Tracking & Progress View", cat: "Functional" },
    { re: /(chat|message|communicate|messaging|notifications|slack)/i, title: "Messaging & Notifications", cat: "Functional" },
  ];

  confirmedPatterns.forEach((p) => {
    const m = text.match(p.re);
    if (m) {
      findings.push({
        type: "confirmed",
        title: p.title,
        category: p.cat,
        confidence: "95%",
        severity: "Verified",
        evidence: `"${m[0]}"`,
        desc: `Explicitly stated in client request under ${p.cat.toLowerCase()}.`,
        clarification: "No clarification needed unless sub-flows are added.",
      });
    }
  });

  const vaguePatterns = [
    {
      re: /(modern payment|payment integration|payment system|payment)/i,
      title: "Payment Gateway & Refund Policy",
      q: "Which payment gateway (Stripe, PayPal, local) and currencies are required, and how are refunds handled?",
      why: "Gateway APIs, PCI scope, and fee structures vary significantly.",
    },
    {
      re: /(similar to amazon|like uber|like airbnb)/i,
      title: "Unbounded Reference Benchmark",
      q: "Which specific workflows from the reference platform are in scope for v1?",
      why: "Marketplace benchmarks can expand scope by 10x if unbounded.",
    },
    {
      re: /(modern|simple|attractive|user-friendly|fast and modern|enterprise-grade)/i,
      title: "Subjective UX / Quality Terms",
      q: "Are there specific accessibility targets (WCAG AA), latency SLAs, or brand guidelines to follow?",
      why: "Subjective adjectives cannot be tested as acceptance criteria.",
    },
  ];

  vaguePatterns.forEach((p) => {
    const m = text.match(p.re);
    if (m) {
      findings.push({
        type: "unclear",
        title: p.title,
        category: "Ambiguity",
        confidence: "88%",
        severity: "High",
        evidence: `"${m[0]}"`,
        desc: "Statement exists in request but lacks actionable technical parameters.",
        clarification: p.q,
      });
      questions.push({ priority: "Critical", q: p.q, why: p.why, related: p.title });
    }
  });

  if (
    (/only admin/i.test(lower) || /administrators can access/i.test(lower)) &&
    /every registered user/i.test(lower)
  ) {
    findings.push({
      type: "contradiction",
      title: "Conflicting Report Access Permissions",
      category: "Security / Roles",
      confidence: "99%",
      severity: "Critical",
      evidence:
        '"Only administrators can access reports" vs. "every registered user should be able to download reports"',
      desc: "Two statements directly contradict each other regarding who can access/download reports.",
      clarification:
        "Confirm whether standard users can download personal order receipts while admins access global reports.",
    });
    questions.push({
      priority: "Critical",
      q: "Should standard registered users only download their own receipts, or global reports?",
      why: "Direct security & RBAC conflict detected in requirements.",
      related: "Report Access",
    });
  } else if (/approve every submitted/i.test(lower) && /automatically advance immediately/i.test(lower)) {
    findings.push({
      type: "contradiction",
      title: "Conflicting Approval Gate Workflow",
      category: "Workflow Logic",
      confidence: "98%",
      severity: "Critical",
      evidence:
        '"Account managers must approve every submitted document" vs. "automatically advance immediately after upload without waiting"',
      desc: "Manual manager approval conflicts directly with automatic workflow progression.",
      clarification: "Define whether auto-advance applies only to low-risk files or if manager review is post-step.",
    });
    questions.push({
      priority: "Critical",
      q: "Should workflows pause for account manager approval or auto-advance immediately after upload?",
      why: "Direct workflow state contradiction detected in onboarding rules.",
      related: "Workflow Gate",
    });
  }

  const missingChecks = [
    {
      re: /(deadline|launch|timeline|weeks|months|date)/i,
      title: "Delivery Timeline & Milestones",
      prio: "Critical" as const,
      q: "What is the target launch date or phased milestone schedule?",
    },
    {
      re: /(role|permission|rbac|moderator|vendor)/i,
      title: "Complete User Role Matrix",
      prio: "Important" as const,
      q: "What exact permissions apply to Guest, Customer, and Admin roles?",
    },
    {
      re: /(fail|error|retry|backup|recovery|sla)/i,
      title: "Error Handling & Recovery",
      prio: "Important" as const,
      q: "What should happen when a payment fails or an external service is unreachable?",
    },
  ];

  missingChecks.forEach((m) => {
    if (!m.re.test(lower)) {
      findings.push({
        type: "missing",
        title: m.title,
        category: "Missing Spec",
        confidence: "100%",
        severity: m.prio,
        evidence: "Not specified in source text",
        desc: `No information provided for ${m.title.toLowerCase()}. Marked as To Be Confirmed.`,
        clarification: m.q,
      });
      questions.push({
        priority: m.prio,
        q: m.q,
        why: `Missing ${m.title.toLowerCase()} creates scope and estimation risk.`,
        related: m.title,
      });
    }
  });

  const confirmedCount = findings.filter((f) => f.type === "confirmed").length;
  const total = Math.max(findings.length, 1);
  const score = Math.min(92, Math.max(24, Math.round((confirmedCount / total) * 100)));

  return { findings, questions, score };
}

export default function NewAnalysisPage() {
  const router = useRouter();
  const { setActiveProjectId, pushToast } = useBriefStore();

  const [projectName, setProjectName] = useState("OmniCart E-Commerce Platform");
  const [category, setCategory] = useState("E-Commerce & Marketplace");
  const [requestText, setRequestText] = useState(EXAMPLE_ECOM_TEXT);
  const [additionalContext, setAdditionalContext] = useState("");
  const [analysisDepth, setAnalysisDepth] = useState<"rapid" | "standard" | "deep">("standard");
  const [file, setFile] = useState<File | null>(null);

  const [activeFilter, setActiveFilter] = useState<"all" | FindingType>("all");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [scanStepIdx, setScanStepIdx] = useState(0);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);
  const [copiedQuestions, setCopiedQuestions] = useState(false);

  useEffect(() => {
    if (!isAnalyzing) return;
    setScanStepIdx(0);
    const interval = setInterval(() => {
      setScanStepIdx((prev) => (prev + 1) % SCAN_STATUS_STEPS.length);
    }, 1500);
    return () => clearInterval(interval);
  }, [isAnalyzing]);

  const preScan = useMemo(() => runClientPreScan(requestText), [requestText]);

  const filteredFindings = useMemo(() => {
    if (activeFilter === "all") return preScan.findings;
    return preScan.findings.filter((f) => f.type === activeFilter);
  }, [preScan.findings, activeFilter]);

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
    if (lower.endsWith(".txt") || lower.endsWith(".md")) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const content = String(ev.target?.result || "");
        if (content.trim()) setRequestText(content);
      };
      reader.readAsText(picked);
    }
  };

  const handleLoadRelayExample = () => {
    setProjectName("RelayDesk Onboarding Portal");
    setCategory("Web Application");
    setRequestText(EXAMPLE_RELAY_TEXT);
    setAdditionalContext("Target launch: Q2. Team: 2 full-stack engineers + 1 designer.");
    setErrorBanner(null);
  };

  const handleLoadEcomExample = () => {
    setProjectName("OmniCart E-Commerce Platform");
    setCategory("E-Commerce & Marketplace");
    setRequestText(EXAMPLE_ECOM_TEXT);
    setAdditionalContext("");
    setErrorBanner(null);
  };

  const handleLoadChatExample = () => {
    setProjectName("PulseChat Team Messaging");
    setCategory("SaaS Web Application");
    setRequestText(EXAMPLE_CHAT_TEXT);
    setAdditionalContext("");
    setErrorBanner(null);
  };

  const handleTryDemoFallback = async () => {
    try {
      setDemoLoading(true);
      const detail = await api.loadDemoProject();
      setActiveProjectId(detail.project.id);
      router.push(`/projects/${detail.project.id}`);
    } catch (err) {
      pushToast({
        title: "Failed to load Live Demo",
        description: err instanceof Error ? err.message : "Backend unavailable",
        variant: "error",
      });
    } finally {
      setDemoLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);

    if (projectName.trim().length < 2) {
      setErrorBanner("Please enter a project name (at least 2 characters).");
      return;
    }
    if (!file && requestText.trim().length < 15) {
      setErrorBanner("Please paste a client project request (min 15 chars) or upload a PDF/DOCX/TXT document.");
      return;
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
        description: `Generated evidence-backed brief for ${detail.project.name}`,
        variant: "success",
      });
      router.push(`/projects/${detail.project.id}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "AI analysis request failed.";
      setErrorBanner(msg);
      setIsAnalyzing(false);
    }
  };

  const handleCopyQuestions = async () => {
    const items = preScan.questions.map((q, i) => `${i + 1}. [${q.priority}] ${q.q}`).join("\n");
    if (!items) return;
    try {
      await navigator.clipboard.writeText(items);
      setCopiedQuestions(true);
      setTimeout(() => setCopiedQuestions(false), 1800);
      pushToast({ title: "Copied client clarification questions", variant: "success" });
    } catch {
      pushToast({ title: "Could not copy to clipboard", variant: "error" });
    }
  };

  const badgeStyle = (type: FindingType) => {
    if (type === "confirmed") return "bg-[#E6F7F1] text-[#003826]";
    if (type === "unclear") return "bg-[#FFF5E5] text-[#462A00]";
    return "bg-[#FFEDEC] text-[#680018]";
  };

  const typeLabel = (type: FindingType) => {
    if (type === "confirmed") return "Confirmed";
    if (type === "unclear") return "Unclear";
    if (type === "missing") return "Missing";
    return "Contradiction";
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
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleLoadEcomExample}
              className="px-3.5 py-2 rounded-lg bg-[#EAF0FF] text-[#172443] text-xs font-semibold hover:bg-[#315EF5] hover:text-white transition-colors"
            >
              Load E-Commerce Example
            </button>
            <button
              type="button"
              onClick={handleLoadChatExample}
              className="px-3.5 py-2 rounded-lg bg-white dark:bg-[#172443] border border-[#C4C5D8] dark:border-[#3A4667] text-[#172443] dark:text-white text-xs font-semibold hover:bg-[#EAF0FF] transition-colors"
            >
              Load Messaging Example
            </button>
            <button
              type="button"
              onClick={handleLoadRelayExample}
              className="px-3.5 py-2 rounded-lg bg-white dark:bg-[#172443] border border-[#C4C5D8] dark:border-[#3A4667] text-[#315EF5] text-xs font-semibold hover:bg-[#EAF0FF] transition-colors inline-flex items-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5" /> Load Example Request
            </button>
          </div>
        </header>

        {/* Error Notice */}
        {errorBanner && (
          <div className="rounded-xl border border-[#E45D68] bg-[#FFEDEC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 text-[#AA3240] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[#AA3240]">Analysis Service Notice</p>
                <p className="text-xs text-[#20283A]">{errorBanner}</p>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleTryDemoFallback}
              disabled={demoLoading}
            >
              <Zap className="w-3.5 h-3.5 text-[#315EF5]" />
              {demoLoading ? "Loading..." : "Explore Curated Live Demo Instead"}
            </Button>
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
                    {SCAN_STATUS_STEPS[scanStepIdx]}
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
                  placeholder="e.g., NovaPay Merchant Portal"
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
                placeholder="Paste client messages, emails, or meeting notes here..."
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

          {/* Multi-Agent Council Live Panel */}
          <aside className="lg:col-span-5 bg-white dark:bg-[#172443] border border-[#E2E6F0] dark:border-[#232F4F] rounded-2xl p-6 flex flex-col gap-4">
            <header className="flex items-center justify-between border-b border-[#E2E6F0] dark:border-[#232F4F] pb-3">
              <div className="flex items-center gap-2">
                <Network className="w-4 h-4 text-[#315EF5]" />
                <h2 className="font-semibold text-base text-[#172443] dark:text-white">
                  Multi-Agent Council
                </h2>
              </div>
              <span
                id="completeness-pill"
                className="font-mono text-xs bg-[#EAF0FF] text-[#172443] dark:bg-[#23335A] dark:text-white px-2.5 py-1 rounded-full tabular-nums"
              >
                Pre-Scan: {preScan.score}%
              </span>
            </header>

            <ul id="agent-council-list" className="flex flex-col gap-2.5">
              {COUNCIL_AGENTS.map((a, idx) => {
                const runningThis = isAnalyzing && idx === scanStepIdx * 2;
                return (
                  <li
                    key={a.id}
                    className="flex items-start justify-between gap-3 p-3 rounded-lg bg-[#F1F4FA] dark:bg-[#1D2A4A] border border-[#E2E6F0] dark:border-[#3A4667]"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#172443] dark:text-white">{a.name}</p>
                      <p className="text-[13px] text-[#555F72] dark:text-[#A1ABC2]">{a.role}</p>
                    </div>
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full shrink-0 ${
                        isAnalyzing
                          ? runningThis
                            ? "bg-[#EAF0FF] text-[#315EF5]"
                            : "bg-[#FFF5E5] text-[#462A00]"
                          : "bg-[#E6F7F1] text-[#003826]"
                      }`}
                    >
                      {isAnalyzing ? (runningThis ? "Running" : "Queued") : "Pre-Scanned"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </aside>
        </section>

        {/* X-Ray Engine Live Pre-Scan Findings */}
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-headline font-semibold text-2xl text-[#172443] dark:text-white">
                X-Ray Engine Findings (Instant Pre-Scan)
              </h2>
              <p className="text-[13px] text-[#555F72] dark:text-[#A1ABC2]">
                Confirmed facts are separated from unclear, missing, and contradictory statements. Click{" "}
                <strong className="text-[#172443] dark:text-white">Analyze Requirements</strong> above for full
                AI council analysis &amp; saved brief generation.
              </p>
            </div>
            <div role="tablist" aria-label="X-Ray Finding Categories" className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "all", label: "All Findings" },
                  { id: "confirmed", label: "Confirmed" },
                  { id: "unclear", label: "Unclear" },
                  { id: "missing", label: "Missing" },
                  { id: "contradiction", label: "Contradictions" },
                ] as const
              ).map((tab) => {
                const selected = activeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveFilter(tab.id)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      selected
                        ? "bg-[#315EF5] text-white"
                        : "bg-white dark:bg-[#172443] border border-[#E2E6F0] dark:border-[#3A4667] text-[#555F72] dark:text-[#A1ABC2] hover:text-[#172443]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div id="xray-findings-grid" className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredFindings.length === 0 ? (
              <div className="md:col-span-2 bg-white dark:bg-[#172443] border border-[#E2E6F0] dark:border-[#232F4F] rounded-2xl p-8 text-center text-sm text-[#555F72] dark:text-[#A1ABC2]">
                No findings in this category.
              </div>
            ) : (
              filteredFindings.map((f, idx) => (
                <article
                  key={`${f.type}-${f.title}-${idx}`}
                  className="bg-white dark:bg-[#172443] border border-[#E2E6F0] dark:border-[#232F4F] rounded-2xl p-6 flex flex-col gap-2.5"
                >
                  <header className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-base text-[#172443] dark:text-white">{f.title}</h3>
                      <span className="font-mono text-xs text-[#555F72] dark:text-[#A1ABC2]">
                        {f.category} &bull; Conf: {f.confidence}
                      </span>
                    </div>
                    <span
                      className={`text-xs font-semibold px-2.5 py-1 rounded-full shrink-0 ${badgeStyle(
                        f.type
                      )}`}
                    >
                      {typeLabel(f.type)}
                    </span>
                  </header>
                  <p className="text-sm text-[#20283A] dark:text-[#EAF0FF]">{f.desc}</p>
                  <div className="bg-[#F1F4FA] dark:bg-[#1D2A4A] border border-[#E2E6F0] dark:border-[#3A4667] rounded-lg p-2.5">
                    <span className="font-mono text-xs text-[#555F72] dark:text-[#A1ABC2]">
                      Evidence: {f.evidence}
                    </span>
                  </div>
                  <p className="text-[13px] text-[#315EF5] dark:text-[#58C8E8]">Next: {f.clarification}</p>
                </article>
              ))
            )}
          </div>
        </section>

        {/* Auto-Generated Prioritized Clarification Questions */}
        <section
          id="clarification"
          className="bg-white dark:bg-[#172443] border border-[#E2E6F0] dark:border-[#232F4F] rounded-2xl p-6 flex flex-col gap-4"
        >
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E6F0] dark:border-[#232F4F] pb-4">
            <div>
              <h2 className="font-headline font-semibold text-lg text-[#172443] dark:text-white">
                Generated Clarification Questions
              </h2>
              <p className="text-[13px] text-[#555F72] dark:text-[#A1ABC2]">
                Prioritized questions derived directly from Unclear, Missing, and Contradiction findings.
              </p>
            </div>
            <button
              id="copy-questions-btn"
              type="button"
              onClick={handleCopyQuestions}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#EAF0FF] text-[#172443] text-xs font-semibold hover:bg-[#315EF5] hover:text-white transition-colors"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copiedQuestions ? "Copied!" : "Copy Client Questions"}</span>
            </button>
          </header>

          {preScan.questions.length === 0 ? (
            <p className="text-sm text-[#555F72] dark:text-[#A1ABC2] py-4">
              Paste a requirement above to preview clarification questions.
            </p>
          ) : (
            <ul id="clarification-list" className="flex flex-col divide-y divide-[#E2E6F0] dark:divide-[#232F4F]">
              {preScan.questions.map((item, i) => (
                <li
                  key={`${item.related}-${i}`}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                          item.priority === "Critical"
                            ? "bg-[#FFEDEC] text-[#680018]"
                            : "bg-[#FFF5E5] text-[#462A00]"
                        }`}
                      >
                        {item.priority}
                      </span>
                      <span className="font-mono text-xs text-[#555F72] dark:text-[#A1ABC2]">
                        Q{i + 1} &bull; {item.related}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#172443] dark:text-white">{item.q}</p>
                    <p className="text-[13px] text-[#555F72] dark:text-[#A1ABC2]">{item.why}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AppShell>
  );
}
