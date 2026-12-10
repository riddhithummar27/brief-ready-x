"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Send, ShieldCheck } from "lucide-react";
import { BriefReadyLogo } from "@/components/brand/BriefReadyLogo";
import { Badge, Button, Card, PriorityBadge, Textarea } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import type { ClientQuestionRecord } from "@/types/brief";

export default function PublicClarificationPage({ params }: { params: { token: string } }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [projectName, setProjectName] = useState("");
  const [category, setCategory] = useState("");
  const [questions, setQuestions] = useState<ClientQuestionRecord[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedCount, setSubmittedCount] = useState<number | null>(null);

  useEffect(() => {
    api
      .getPublicClarification(params.token)
      .then((res) => {
        setProjectName(res.project_name);
        setCategory(res.category);
        setQuestions(res.questions);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const answers = Object.entries(drafts)
      .filter(([, val]) => val.trim().length > 0)
      .map(([question_id, client_answer]) => ({ question_id, client_answer: client_answer.trim() }));
    if (answers.length === 0) return;

    setSubmitting(true);
    try {
      const res = await api.submitPublicClarification(params.token, answers);
      setQuestions(res.questions);
      setSubmittedCount(res.updated_count);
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

            {submittedCount !== null && (
              <Card className="p-4 border-[#20A779] bg-[#20A779]/10 flex items-center gap-2.5 text-sm text-[#172443]">
                <CheckCircle2 className="w-5 h-5 text-[#20A779] shrink-0" />
                <span>
                  Recorded <strong>{submittedCount}</strong> response(s). Your project team can now
                  regenerate the brief with your decisions.
                </span>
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
                  onChange={(e) => setDrafts({ ...drafts, [q.id]: e.target.value })}
                  placeholder="Enter your decision or clarification here..."
                />
              </Card>
            ))}

            <div className="flex justify-end">
              <Button
                type="submit"
                size="lg"
                disabled={submitting}
                className="bg-[#315EF5] hover:bg-[#244CE0] text-white"
              >
                <Send className="w-4 h-4" />
                {submitting ? "Submitting..." : "Submit Clarifications"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
