"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  CheckCircle2,
  FilePlus2,
  Layers,
  Loader2,
  Mail,
  RotateCcw,
  ScanText,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { DEMO_SCENARIOS_FALLBACK, JUDGE_DEMO_CREDENTIALS } from "@/lib/demoScenarios";
import { getStoredAuthUser } from "@/lib/session";
import { useBriefStore } from "@/store/useBriefStore";
import type { DemoScenario } from "@/types/brief";

function difficultyVariant(diff: DemoScenario["difficulty"]): "mint" | "amber" | "coral" {
  if (diff === "Beginner") return "mint";
  if (diff === "Intermediate") return "amber";
  return "coral";
}

export default function DemoScenariosPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { setActiveProjectId, pushToast } = useBriefStore();
  const [runningId, setRunningId] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);

  const authUser = getStoredAuthUser();
  const isDemoUser = authUser?.email?.toLowerCase() === JUDGE_DEMO_CREDENTIALS.email;

  const { data } = useQuery({
    queryKey: ["demo-scenarios"],
    queryFn: api.listDemoScenarios,
    staleTime: 60_000,
  });

  const scenarios = data?.scenarios?.length ? data.scenarios : DEMO_SCENARIOS_FALLBACK;

  const handleLoadIntoAnalyze = (scenario: DemoScenario) => {
    router.push(`/analyze?scenario=${encodeURIComponent(scenario.id)}`);
  };

  const handleAnalyzeDirect = async (scenario: DemoScenario) => {
    if (runningId) return;
    setRunningId(scenario.id);
    try {
      const detail = await api.analyzeProject({
        projectName: scenario.project_name,
        projectCategory: scenario.category,
        requestText: scenario.raw_request,
        additionalContext: scenario.additional_context,
        analysisDepth: "standard",
      });
      setActiveProjectId(detail.project.id);
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      pushToast({
        title: `Analyzed Scenario ${scenario.number}`,
        description: `Live Groq X-Ray analysis complete for ${detail.project.name} (${detail.project.completeness_score}/100).`,
        variant: "success",
      });
      router.push(`/projects/${detail.project.id}`);
    } catch (err) {
      pushToast({
        title: "Analysis failed",
        description: err instanceof Error ? err.message : "Could not analyze scenario.",
        variant: "error",
      });
      setRunningId(null);
    }
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      const res = await api.resetDemoData();
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      pushToast({
        title: "Demo Workspace Reset",
        description: res.message,
        variant: "success",
      });
    } catch (err) {
      pushToast({
        title: "Reset failed",
        description: err instanceof Error ? err.message : "Could not reset demo projects.",
        variant: "error",
      });
    } finally {
      setResetting(false);
    }
  };

  return (
    <AppShell
      title="Judge Demo Scenarios"
      subtitle="Run live Groq X-Ray analyses across 4 curated real-world test cases"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {isDemoUser && (
            <Button
              size="sm"
              variant="outline"
              disabled={resetting}
              onClick={handleResetDemo}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {resetting ? "Resetting..." : "Reset Demo Data"}
            </Button>
          )}
          <Link href="/projects">
            <Button size="sm" variant="outline">
              Stored Projects <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>
      }
    >
      <div className="space-y-6">
        <Card className="p-5 bg-white dark:bg-[#172443] border-[#E2E6F0] dark:border-[#232F4F] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="blue">Live Groq Pipeline</Badge>
              {isDemoUser && <Badge variant="mint">Hackathon Judge Demo Account</Badge>}
            </div>
            <h2 className="font-headline font-bold text-xl text-[#172443] dark:text-white">
              Test All Three Round 3 Improvements Live
            </h2>
            <p className="text-xs sm:text-sm text-[#555F72] dark:text-[#A1ABC2] max-w-3xl">
              Nothing below uses pre-written AI outputs. Clicking <strong>Analyze Requirements</strong> runs the full
              multi-stage X-Ray &amp; Groq pipeline so you can compare the original request against evidence-backed
              requirements, send/test client clarifications, and generate an engineering blueprint.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#F1F4FA] dark:bg-[#1D2A4A] px-3 py-1.5 text-xs font-medium text-[#172443] dark:text-white">
              <ScanText className="w-3.5 h-3.5 text-[#315EF5]" /> Evidence X-Ray
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#F1F4FA] dark:bg-[#1D2A4A] px-3 py-1.5 text-xs font-medium text-[#172443] dark:text-white">
              <Mail className="w-3.5 h-3.5 text-[#20A779]" /> Client Email &amp; Portal
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#F1F4FA] dark:bg-[#1D2A4A] px-3 py-1.5 text-xs font-medium text-[#172443] dark:text-white">
              <Layers className="w-3.5 h-3.5 text-[#315EF5]" /> Blueprint Roadmap
            </span>
          </div>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {scenarios.map((scenario) => {
            const isRunningThis = runningId === scenario.id;
            const anyRunning = runningId !== null;
            return (
              <Card
                key={scenario.id}
                className="p-6 bg-white dark:bg-[#172443] border-[#E2E6F0] dark:border-[#232F4F] flex flex-col justify-between gap-4"
              >
                <div className="space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#315EF5] dark:text-[#58C8E8]">
                      SCENARIO {scenario.number}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={difficultyVariant(scenario.difficulty)}>
                        {scenario.difficulty}
                      </Badge>
                      <Badge variant="neutral">{scenario.category}</Badge>
                    </div>
                  </div>

                  <div>
                    <h3 className="font-headline font-bold text-lg text-[#172443] dark:text-white">
                      {scenario.title}
                    </h3>
                    <p className="text-xs text-[#555F72] dark:text-[#A1ABC2] mt-1">
                      {scenario.summary}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#F7F8FA] dark:bg-[#1D2A4A] border border-[#E2E6F0] dark:border-[#3A4667] p-3.5 space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#555F72] dark:text-[#A1ABC2]">
                      Client Request Prompt ({scenario.project_name})
                    </p>
                    <p className="text-xs leading-relaxed text-[#20283A] dark:text-[#EAF0FF] whitespace-pre-line">
                      {scenario.raw_request}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-[#172443] dark:text-white">
                      What This Scenario Tests
                    </p>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {scenario.testing_purpose.map((goal) => (
                        <li
                          key={goal}
                          className="flex items-start gap-1.5 text-xs text-[#555F72] dark:text-[#A1ABC2]"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#20A779] shrink-0 mt-0.5" />
                          <span>{goal}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E2E6F0] dark:border-[#232F4F] flex flex-wrap items-center gap-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={anyRunning}
                    onClick={() => handleLoadIntoAnalyze(scenario)}
                    className="flex-1 min-w-[140px]"
                  >
                    <FilePlus2 className="w-4 h-4" />
                    Load Scenario
                  </Button>
                  <Button
                    type="button"
                    disabled={anyRunning}
                    onClick={() => handleAnalyzeDirect(scenario)}
                    className="flex-1 min-w-[170px] bg-[#315EF5] hover:bg-[#172443] text-white"
                  >
                    {isRunningThis ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Analyzing via Groq...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        Analyze Requirements
                      </>
                    )}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
