"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, KeyRound, LogOut, ShieldCheck, UserCheck } from "lucide-react";
import { BriefReadyLogo } from "@/components/brand/BriefReadyLogo";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { PublicNav } from "@/components/layout/PublicNav";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { getSupabaseClient } from "@/lib/session";
import { useBriefStore } from "@/store/useBriefStore";

export default function AuthPage() {
  const { pushToast } = useBriefStore();
  const [mode, setMode] = useState<"signin" | "signup" | "reset">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const supabase = getSupabaseClient();

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getUser().then(({ data }) => {
      setUserEmail(data.user?.email ?? null);
    });
  }, [supabase]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) {
      pushToast({
        title: "Supabase Auth not configured",
        description: "Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to enable accounts. Anonymous demo sessions remain active.",
        variant: "warning",
      });
      return;
    }
    setLoading(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        setUserEmail(email);
        pushToast({ title: "Signed in", description: `Welcome back, ${email}`, variant: "success" });
      } else if (mode === "signup") {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        pushToast({ title: "Account created", description: "Check your email to confirm your account.", variant: "success" });
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email);
        if (error) throw error;
        pushToast({ title: "Password reset sent", description: `Reset instructions sent to ${email}.`, variant: "success" });
      }
    } catch (err) {
      pushToast({
        title: "Authentication error",
        description: err instanceof Error ? err.message : "Could not authenticate.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUserEmail(null);
    pushToast({ title: "Signed out", variant: "default" });
  };

  const handleGoogleSignIn = async () => {
    if (!supabase) {
      pushToast({
        title: "Google OAuth unavailable",
        description: "Supabase Auth env keys are not configured. Continue directly via the Public Demo.",
        variant: "warning",
      });
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/dashboard`,
        },
      });
      if (error) throw error;
    } catch (err) {
      pushToast({
        title: "Google sign-in error",
        description: err instanceof Error ? err.message : "Could not initiate Google OAuth.",
        variant: "error",
      });
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] dark:bg-[#0F1629]">
      <PublicNav />
      <main className="flex-1 max-w-md mx-auto w-full px-4 py-14 space-y-6">
        <div className="text-center space-y-2.5">
          <div className="inline-flex items-center justify-center gap-2 mb-1">
            <BriefReadyLogo size={32} />
            <Badge variant="blue">Optional Account</Badge>
          </div>
          <h1 className="font-heading font-bold text-3xl text-[#172443] dark:text-white">BriefReady X Account</h1>
          <p className="text-sm text-[#555F72] dark:text-[#A1ABC2]">
            Sign in to sync briefs across devices, or{" "}
            <Link href="/dashboard" className="text-[#315EF5] font-medium underline">
              continue to your workspace without signing in
            </Link>
            .
          </p>
        </div>

        <Card className="p-6 space-y-5">
          {userEmail ? (
            <div className="space-y-4 text-center">
              <UserCheck className="w-10 h-10 text-[#27B889] mx-auto" />
              <div>
                <p className="text-sm font-semibold text-ink">Signed in as</p>
                <p className="text-xs font-mono text-ink-secondary">{userEmail}</p>
              </div>
              <div className="flex justify-center gap-2">
                <Link href="/dashboard">
                  <Button>Open Dashboard</Button>
                </Link>
                <Button variant="outline" onClick={handleSignOut}>
                  <LogOut className="w-4 h-4" /> Sign Out
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-1 bg-background p-1 rounded-xl border border-border">
                {(["signin", "signup", "reset"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`py-1.5 text-xs font-medium rounded-lg transition ${
                      mode === m ? "bg-surface shadow-sm text-ink" : "text-ink-secondary"
                    }`}
                  >
                    {m === "signin" ? "Sign In" : m === "signup" ? "Sign Up" : "Reset"}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-ink mb-1">Email</label>
                  <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />
                </div>
                {mode !== "reset" && (
                  <div>
                    <label className="block text-xs font-medium text-ink mb-1">Password</label>
                    <Input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
                  </div>
                )}
                <Button type="submit" className="w-full" disabled={loading}>
                  <KeyRound className="w-4 h-4" />
                  {loading
                    ? "Processing..."
                    : mode === "signin"
                    ? "Sign In"
                    : mode === "signup"
                    ? "Create Account"
                    : "Send Reset Email"}
                </Button>
              </form>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-[#E2E6F0] dark:border-[#232F4F]" />
                <span className="shrink mx-3 text-[11px] font-mono uppercase text-[#798398]">OR</span>
                <div className="flex-grow border-t border-[#E2E6F0] dark:border-[#232F4F]" />
              </div>

              <div className="space-y-2.5">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleGoogleSignIn}
                  disabled={loading}
                  className="w-full"
                >
                  Continue with Google
                </Button>
                <Link href="/dashboard" className="block">
                  <Button
                    type="button"
                    variant="secondary"
                    className="w-full bg-[#172443] hover:bg-[#315EF5] text-white"
                  >
                    Open Workspace (No Sign-In) <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              </div>

              <div className="rounded-xl bg-background border border-border p-3 text-xs text-ink-secondary flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#27B889] shrink-0 mt-0.5" />
                <span>
                  {supabase
                    ? "Supabase Auth is active for protected project syncing."
                    : "Supabase Auth environment keys are optional for local demo evaluation—anonymous session isolation is active."}
                </span>
              </div>
            </>
          )}
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
