"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Pencil, Send, ShieldCheck, Sparkles } from "lucide-react";
import { BriefReadyLogo } from "@/components/brand/BriefReadyLogo";
import { Badge, Button, Card, PriorityBadge, Textarea } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import type { ClientQuestionRecord } from "@/types/brief";
import type { PublicRequirementReviewItem } from "@/types/brief";

export default function PublicClarificationPage({ params }: { params: { token: string } }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [validationNote, setValidationNote] = useState<string | null>(null);
  const [projectName, setProjectName] = useState("");
  const [category, setCategory] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [questions, setQuestions] = useState<ClientQuestionRecord[]>([]);
  const [reviewRequirements, setReviewRequirements] = useState<PublicRequirementReviewItem[]>([]);
  const [approvedCodes, setApprovedCodes] = useState<string[]>([]);
  const [approvalNote, setApprovalNote] = useState("");
  const [approving, setApproving] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [viewMode, setViewMode] = useState<"form" | "submitted" | "thankyou">("form");
  const [submitSummary, setSubmitSummary] = useState<{
    updated_count: number;
    updated_requirements_count?: number;
    brief_regenerated?: boolean;
    completeness_score?: number | null;
  } | null>(null);

  useEffect(() => {
    api
      .getPublicClarification(params.token)
      .then((res) => {
        setProjectName(res.project_name);
        setCategory(res.category);
        setQuestions(res.questions);
        setReviewRequirements(res.requirements_for_approval || []);
        setApprovedCodes(res.approved_requirement_codes || []);
        const init: Record<string, string> = {};
        res.questions.forEach((q) => {
          init[q.id] = q.client_answer || "";
        });
        setDrafts(init);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Invalid or expired clarification link.");
      })
      .finally(() => setLoading(false));
  }, [params.token]);

  const handleApprove = async () => {
    setValidationNote(null);
    setApproving(true);
    try {
      const res = await api.approvePublicRequirements(params.token, {
        client_name: clientName,
        client_email: clientEmail,
        approved_codes: approvedCodes,
        approval_note: approvalNote,
      });
      setApprovedCodes(res.approved_requirement_codes);
      setReviewRequirements(res.requirements_for_approval || reviewRequirements);
      setValidationNote(`Approval recorded for ${res.approved_count} requirement(s).`);
    } catch (err) {
      setValidationNote(err instanceof Error ? err.message : "Could not record approval.");
    } finally {
      setApproving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationNote(null);
    const answers = Object.entries(drafts)
      .filter(([, val]) => val.trim().length > 0)
      .map(([question_id, client_answer]) => ({ question_id, client_answer: client_answer.trim() }));
    if (answers.length === 0) {
      setValidationNote("Please enter at least one response before submitting.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.submitPublicClarification(params.token, answers, {
        client_name: clientName,
        client_email: clientEmail,
      });
      setQuestions(res.questions);
      const synced: Record<string, string> = {};
      res.questions.forEach((q) => {
        synced[q.id] = q.client_answer || drafts[q.id] || "";
      });
      setDrafts(synced);
      setSubmitSummary({
        updated_count: res.updated_count,
        updated_requirements_count: res.updated_requirements_count,
        brief_regenerated: res.brief_regenerated,
        completeness_score: res.completeness_score,
      });
      setViewMode("submitted");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit responses.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#20283A] py-10 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <BriefReadyLogo size={34} />
            <span className="font-heading font-bold text-base text-[#172443]">
              BriefReady <span className="text-[#315EF5]">X</span>
            </span>
          </Link>
          <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#20A779]">
            <ShieldCheck className="w-4 h-4" /> Secure Client Portal (No Sign-In Required)
          </span>
        </div>

        {loading ? (
          <Card className="p-10 text-center text-sm text-ink-secondary">
            Loading clarification checklist...
          </Card>
        ) : error ? (
          <Card className="p-8 text-center space-y-3 border-[#E45D68]">
            <p className="text-sm font-semibold text-[#E45D68]">{error}</p>
            <Link href="/">
              <Button variant="outline">Back to BriefReady X</Button>
            </Link>
          </Card>
        ) : viewMode === "thankyou" ? (
          <Card className="p-10 text-center space-y-5 bg-white border-[#E2E6F0]">
            <div className="w-16 h-16 rounded-full bg-[#E6F7F1] text-[#20A779] flex items-center justify-center mx-auto">
              <Sparkles className="w-8 h-8" />
            </div>
            <div className="space-y-2 max-w-lg mx-auto">
              <Badge variant="mint">Clarifications Finalized</Badge>
              <h1 className="font-heading font-extrabold text-2xl sm:text-3xl text-[#172443]">
                Thank You!
              </h1>
              <p className="text-sm text-[#555F72] leading-relaxed">
                Your responses for <strong className="text-[#172443]">{projectName}</strong> have
                been saved and shared with the development team. The project brief has been
                updated automatically based on your decisions.
              </p>
              <p className="text-xs text-[#798398]">
                You can safely close this page now.
              </p>
            </div>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setViewMode("form")}
              >
                <Pencil className="w-4 h-4" />
                Edit Response
              </Button>
              <Link href="/">
                <Button type="button" className="bg-[#315EF5] hover:bg-[#244CE0] text-white">
                  Back to BriefReady X
                </Button>
              </Link>
            </div>
          </Card>
        ) : viewMode === "submitted" && submitSummary ? (
          <div className="space-y-5">
            <Card className="p-6 bg-[#172443] text-white border-none space-y-2">
              <Badge variant="mint">{category}</Badge>
              <h1 className="font-heading font-extrabold text-2xl">{projectName}</h1>
              <p className="text-xs sm:text-sm text-white/75">
                Your clarification responses have been submitted. Choose whether to review and edit
                your answers or finish.
              </p>
            </Card>

            <Card className="p-6 border-[#20A779] bg-[#E6F7F1] space-y-4">
              <div className="flex items-start gap-3 text-[#003826]">
                <CheckCircle2 className="w-6 h-6 text-[#20A779] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h2 className="font-heading font-bold text-base text-[#003826]">
                    Clarifications Submitted
                  </h2>
                  <p className="text-sm">
                    Recorded <strong>{submitSummary.updated_count}</strong> answer(s).{" "}
                    {submitSummary.brief_regenerated
                      ? `Updated ${submitSummary.updated_requirements_count ?? 0} linked requirement(s) and automatically regenerated the final project brief${
                          typeof submitSummary.completeness_score === "number"
                            ? ` (${submitSummary.completeness_score}% complete)`
                            : ""
                        }.`
                      : "Your project team can now review your decisions."}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setViewMode("form")}
                  className="bg-white border-[#C4C5D8] text-[#172443] hover:bg-[#EAF0FF]"
                >
                  <Pencil className="w-4 h-4" />
                  Edit Response
                </Button>
                <Button
                  type="button"
                  onClick={() => setViewMode("thankyou")}
                  className="bg-[#315EF5] hover:bg-[#244CE0] text-white"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Thank You
                </Button>
              </div>
            </Card>

            <div className="space-y-3">
              <h3 className="font-heading font-bold text-sm text-[#172443]">
                Submitted Responses Summary
              </h3>
              {questions.map((q, idx) => (
                <Card key={q.id} className="p-4 space-y-2 bg-white border-[#E2E6F0]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-[#315EF5] font-semibold">
                      Question {idx + 1}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <PriorityBadge priority={q.priority} />
                      <Badge variant={q.status === "answered" ? "mint" : "amber"}>
                        {q.status.toUpperCase()}
                      </Badge>
                    </div>
                  </div>
                  <p className="font-heading font-semibold text-sm text-[#172443]">
                    {q.question_text}
                  </p>
                  <div className="rounded-lg bg-[#F7F8FA] border border-[#E2E6F0] px-3 py-2 text-sm text-[#20283A]">
                    {q.client_answer?.trim() ? (
                      q.client_answer
                    ) : (
                      <span className="text-[#798398] italic">No response provided yet.</span>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <Card className="p-6 bg-[#172443] text-white border-none space-y-2">
              <Badge variant="mint">{category}</Badge>
              <h1 className="font-heading font-extrabold text-2xl">{projectName}</h1>
              <p className="text-xs sm:text-sm text-white/75">
                Please clarify the prioritized decisions below so engineering can finalize an
                accurate, conflict-free project brief.
              </p>
            </Card>

            {validationNote && (
              <Card className="p-3.5 border-[#E9A23B] bg-[#FFF5E5] text-xs sm:text-sm text-[#462A00]">
                {validationNote}
              </Card>
            )}

            {questions.map((q, idx) => (
              <Card key={q.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <span className="font-mono text-[11px] text-[#315EF5] font-semibold">
                      Question {idx + 1}
                    </span>
                    <h2 className="font-heading font-bold text-sm sm:text-base text-[#172443]">
                      {q.question_text}
                    </h2>
                    <p className="text-xs text-[#798398]">Why it matters: {q.reason}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <PriorityBadge priority={q.priority} />
                    <Badge variant={q.status === "answered" ? "mint" : "amber"}>
                      {q.status.toUpperCase()}
                    </Badge>
                  </div>
                </div>
                <Textarea
                  rows={2}
                  value={drafts[q.id] ?? ""}
                  onChange={(e) => {
                    setValidationNote(null);
                    setDrafts({ ...drafts, [q.id]: e.target.value });
                  }}
                  placeholder="Enter your decision or clarification here..."
                />
              </Card>
            ))}

            {reviewRequirements.length > 0 && (
              <Card className="p-5 space-y-3 border-[#20A779]/40">
                <div>
                  <h2 className="font-heading font-bold text-sm text-[#172443]">Review and approve requirements</h2>
                  <p className="text-xs text-[#798398] mt-1">Your approval records the selected scope for the project team.</p>
                </div>
                <div className="space-y-2">
                  {reviewRequirements.map((req) => (
                    <label key={req.code} className="flex items-start gap-3 rounded-lg border border-[#E2E6F0] p-3 text-sm">
                      <input type="checkbox" checked={approvedCodes.includes(req.code)} onChange={(e) => setApprovedCodes((current) => e.target.checked ? Array.from(new Set([...current, req.code])) : current.filter((code) => code !== req.code))} className="mt-0.5 accent-[#20A779]" />
                      <span><strong>{req.code} · {req.title}</strong><span className="block text-xs text-[#798398] mt-1">{req.description}</span></span>
                    </label>
                  ))}
                </div>
                <Textarea rows={2} value={approvalNote} onChange={(e) => setApprovalNote(e.target.value)} placeholder="Optional approval note" />
                <div className="flex justify-end">
                  <Button type="button" disabled={approving} onClick={handleApprove} className="bg-[#20A779] hover:bg-[#16845F] text-white">
                    <CheckCircle2 className="w-4 h-4" /> {approving ? "Recording..." : "Approve Selected Scope"}
                  </Button>
                </div>
              </Card>
            )}

            <Card className="p-5 space-y-3">
              <h2 className="font-heading font-bold text-sm text-[#172443]">Your details (optional)</h2>
              <p className="text-xs text-[#798398]">These identify who provided each decision in the project history.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Your name"
                  maxLength={120}
                  className="w-full rounded-lg border border-[#C4C5D8] bg-white px-3 py-2 text-sm text-[#20283A]"
                />
                <input
                  type="email"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="Email address"
                  maxLength={200}
                  className="w-full rounded-lg border border-[#C4C5D8] bg-white px-3 py-2 text-sm text-[#20283A]"
                />
              </div>
            </Card>

            <div className="flex justify-end">
              <Button
                type="submit"
                size="lg"
                disabled={submitting}
                className="bg-[#315EF5] hover:bg-[#244CE0] text-white"
              >
                <Send className="w-4 h-4" />
                {submitting
                  ? "Submitting..."
                  : submitSummary
                    ? "Save Updated Clarifications"
                    : "Submit Clarifications"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
