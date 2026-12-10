"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Database, KeyRound, Moon, Shield, Sun } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { getOrCreateSessionId } from "@/lib/session";
import { useBriefStore } from "@/store/useBriefStore";

export default function SettingsPage() {
  const { darkMode, setDarkMode } = useBriefStore();
  const { data: health } = useQuery({
    queryKey: ["health"],
    queryFn: api.health,
  });

  const sessionId = typeof window !== "undefined" ? getOrCreateSessionId() : "—";

  return (
    <AppShell
      title="Settings"
      subtitle="Appearance, backend intelligence connectivity, and session isolation"
    >
      <div className="max-w-3xl mx-auto space-y-5">
        <Card className="p-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {darkMode ? <Moon className="w-5 h-5 text-[#5B83FF]" /> : <Sun className="w-5 h-5 text-[#E9AA45]" />}
            <div>
              <h2 className="font-heading font-bold text-base text-ink">Interface Theme</h2>
              <p className="text-xs text-ink-secondary">
                Switch between executive light mode (#F6F8FC) and navy dark mode.
              </p>
            </div>
          </div>
          <Button variant="outline" onClick={() => setDarkMode(!darkMode)}>
            {darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
          </Button>
        </Card>

        <Card className="p-6 space-y-4">
          <h2 className="font-heading font-bold text-base text-ink flex items-center gap-2">
            <Database className="w-4 h-4 text-[#4169E1]" /> Backend Service Status
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl border border-border bg-background p-3.5 flex items-center justify-between">
              <span className="text-ink-secondary">Gemini AI Engine</span>
              <Badge variant={health?.gemini_configured ? "mint" : "amber"}>
                {health?.gemini_configured ? "CONFIGURED" : "KEY NEEDED"}
              </Badge>
            </div>
            <div className="rounded-xl border border-border bg-background p-3.5 flex items-center justify-between">
              <span className="text-ink-secondary">Database Mode</span>
              <Badge variant="blue">
                {health?.persistence_mode === "supabase" ? "SUPABASE PG" : "LOCAL SQLITE"}
              </Badge>
            </div>
          </div>
        </Card>

        <Card className="p-6 space-y-3">
          <h2 className="font-heading font-bold text-base text-ink flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#27B889]" /> Session &amp; Account
          </h2>
          <p className="text-xs text-ink-secondary">
            Your anonymous session ID isolates your projects from other evaluators:
          </p>
          <code className="block rounded-xl bg-background border border-border px-3 py-2 text-xs font-mono text-ink">
            {sessionId}
          </code>
          <div className="pt-1 flex items-center gap-2">
            <Link href="/auth">
              <Button size="sm" variant="outline">
                <KeyRound className="w-3.5 h-3.5" /> Manage Supabase Account
              </Button>
            </Link>
            <span className="text-xs text-ink-secondary flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#27B889]" /> Sign-in optional
            </span>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
