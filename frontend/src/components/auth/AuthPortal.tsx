"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { BriefReadyLogo } from "@/components/brand/BriefReadyLogo";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { JUDGE_DEMO_CREDENTIALS } from "@/lib/demoScenarios";
import {
  AuthUser,
  clearAuthSession,
  getStoredAuthToken,
  getStoredAuthUser,
  getSupabaseClient,
  setAuthSession,
} from "@/lib/session";
import { useBriefStore } from "@/store/useBriefStore";

export type AuthMode = "signin" | "signup" | "reset";

export function AuthPortal({ initialMode = "signin" }: { initialMode?: AuthMode }) {
  const router = useRouter();
  const { pushToast } = useBriefStore();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [verificationCode, setVerificationCode] = useState("");
  const [inAppCodeNotice, setInAppCodeNotice] = useState<string | null>(null);
  const [resetRequested, setResetRequested] = useState(false);

  const [activeUser, setActiveUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const supabase = getSupabaseClient();
  const [nextPath, setNextPath] = useState("/dashboard");

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const rawNext = new URLSearchParams(window.location.search).get("next");
    if (rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//")) {
      setNextPath(rawNext);
    } else {
      setNextPath("/dashboard");
    }
  }, []);

  useEffect(() => {
    const cachedUser = getStoredAuthUser();
    const token = getStoredAuthToken();
    if (cachedUser && token) {
      setActiveUser(cachedUser);
      api
        .getCurrentUser()
        .then((res) => {
          setActiveUser(res.user);
          setAuthSession(token, res.user);
        })
        .catch(() => {
          clearAuthSession();
          setActiveUser(null);
        });
      return;
    }

    if (supabase) {
      supabase.auth.getUser().then(({ data }) => {
        if (data.user?.email) {
          setActiveUser({
            id: data.user.id,
            full_name: (data.user.user_metadata?.full_name as string) || "",
            email: data.user.email,
            email_verified: Boolean(data.user.email_confirmed_at),
          });
        }
      });
    }
  }, [supabase]);

  const hasMinLen = password.length >= 8;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await api.login({ email: email.trim(), password });
      setAuthSession(res.access_token, res.user);
      setActiveUser(res.user);
      pushToast({
        title: "Signed in",
        description: res.message,
        variant: "success",
      });
      router.push(nextPath);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not sign in.";
      setErrorMsg(msg);
      pushToast({ title: "Sign-in failed", description: msg, variant: "error" });
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!hasMinLen || !hasLetter || !hasNumber) {
      setErrorMsg("Password must be at least 8 characters and include letters and a number.");
      return;
    }
    if (!passwordsMatch) {
      setErrorMsg("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const res = await api.signup({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
      });
      if (res.access_token) {
        setAuthSession(res.access_token, res.user);
      }
      setActiveUser(res.user);
      pushToast({
        title: "Account created",
        description: res.message,
        variant: "success",
      });
      router.push(nextPath);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not create account.";
      setErrorMsg(msg);
      pushToast({ title: "Sign-up failed", description: msg, variant: "error" });
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      if (!resetRequested) {
        const res = await api.forgotPassword(email.trim());
        setInAppCodeNotice(res.reset_code || null);
        setResetRequested(true);
        pushToast({ title: "Reset code generated", description: res.message, variant: "success" });
      } else {
        if (!hasMinLen || !hasLetter || !hasNumber) {
          setErrorMsg("New password must be at least 8 characters and include letters and a number.");
          setLoading(false);
          return;
        }
        const res = await api.resetPassword({
          email: email.trim(),
          code: verificationCode.trim(),
          new_password: password,
        });
        setResetRequested(false);
        setInAppCodeNotice(null);
        setVerificationCode("");
        setPassword("");
        setMode("signin");
        pushToast({ title: "Password updated", description: res.message, variant: "success" });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Password reset failed.";
      setErrorMsg(msg);
      pushToast({ title: "Reset failed", description: msg, variant: "error" });
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await api.demoLogin();
      setAuthSession(res.access_token, res.user);
      setActiveUser(res.user);
      pushToast({
        title: "Judge Demo Ready",
        description: res.message,
        variant: "success",
      });
      router.push(nextPath === "/dashboard" ? "/scenarios" : nextPath);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not sign in to demo account.";
      setErrorMsg(msg);
      pushToast({ title: "Demo sign-in failed", description: msg, variant: "error" });
    } finally {
      setLoading(false);
    }
  };

  const handleFillDemoCredentials = () => {
    setErrorMsg(null);
    setMode("signin");
    setEmail(JUDGE_DEMO_CREDENTIALS.email);
    setPassword(JUDGE_DEMO_CREDENTIALS.password);
    pushToast({
      title: "Demo credentials filled",
      description: "Click Login to sign in with the Judge Demo account.",
      variant: "default",
    });
  };

  const handleSignOut = async () => {
    clearAuthSession();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setActiveUser(null);
    pushToast({ title: "Signed out", variant: "default" });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F8FA] dark:bg-[#0F1629] px-4 py-10">
      <main className="max-w-md mx-auto w-full space-y-6">
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex items-center justify-center gap-2 mb-1">
            <BriefReadyLogo size={32} />
            <Badge variant="blue">Verified Accounts</Badge>
          </Link>
          <h1 className="font-heading font-bold text-3xl text-[#172443] dark:text-white">
            {mode === "signup"
              ? "Create Your Account"
              : mode === "reset"
                ? "Reset Password"
                : "Sign In to BriefReady X"}
          </h1>
          <p className="text-sm text-[#555F72] dark:text-[#A1ABC2]">
            Protect and sync your project briefs across sessions.
          </p>
        </div>

        <Card className="p-6 space-y-5 bg-white dark:bg-[#172443] border-[#E2E6F0] dark:border-[#232F4F]">
          {activeUser ? (
            <div className="space-y-4 text-center py-2">
              <div className="w-12 h-12 rounded-full bg-[#E6F7F1] text-[#20A779] flex items-center justify-center mx-auto">
                <UserCheck className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-center gap-2">
                  <p className="text-base font-bold text-[#172443] dark:text-white">
                    {activeUser.full_name || "BriefReady X User"}
                  </p>
                  {activeUser.email_verified && <Badge variant="mint">Verified</Badge>}
                </div>
                <p className="text-xs font-mono text-[#555F72] dark:text-[#A1ABC2]">
                  {activeUser.email}
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                <Link href={nextPath}>
                  <Button className="bg-[#315EF5] hover:bg-[#244CE0] text-white">
                    Open Workspace <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
                <Button variant="outline" onClick={handleSignOut}>
                  <LogOut className="w-4 h-4" /> Sign Out
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-1 bg-[#F7F8FA] dark:bg-[#0F1629] p-1 rounded-xl border border-[#E2E6F0] dark:border-[#232F4F]">
                {[
                  { id: "signin" as const, label: "Login" },
                  { id: "signup" as const, label: "Sign Up" },
                  { id: "reset" as const, label: "Reset" },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setResetRequested(false);
                      setInAppCodeNotice(null);
                      setMode(tab.id);
                    }}
                    className={`py-2 text-xs font-semibold rounded-lg transition ${
                      mode === tab.id
                        ? "bg-white dark:bg-[#1D2A4A] shadow-sm text-[#172443] dark:text-white"
                        : "text-[#555F72] dark:text-[#A1ABC2] hover:text-[#172443]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-[#E45D68] bg-[#FFEDEC] px-3.5 py-2.5 text-xs text-[#AA3240]">
                  {errorMsg}
                </div>
              )}

              {mode === "reset" ? (
                <form onSubmit={handlePasswordReset} className="space-y-3.5">
                  <div>
                    <label htmlFor="reset-email" className="block text-xs font-semibold text-[#172443] dark:text-white mb-1">
                      Account Email
                    </label>
                    <Input
                      id="reset-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@company.com"
                    />
                  </div>

                  {resetRequested && (
                    <>
                      {inAppCodeNotice && (
                        <div className="rounded-xl bg-[#E6F7F1] border border-[#20A779] p-3 text-xs text-[#003826] flex items-center justify-between">
                          <div>
                            <span className="font-semibold">Reset code: </span>
                            <span className="font-mono font-bold tracking-widest">
                              {inAppCodeNotice}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setVerificationCode(inAppCodeNotice)}
                            className="text-xs font-semibold text-[#006C4C] underline"
                          >
                            Fill
                          </button>
                        </div>
                      )}
                      <div>
                        <label htmlFor="reset-code" className="block text-xs font-semibold text-[#172443] dark:text-white mb-1">
                          6-Digit Reset Code
                        </label>
                        <Input
                          id="reset-code"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          required
                          value={verificationCode}
                          onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ""))}
                          placeholder="123456"
                          className="font-mono tracking-[0.2em] text-center"
                        />
                      </div>
                      <div>
                        <label htmlFor="reset-new-pw" className="block text-xs font-semibold text-[#172443] dark:text-white mb-1">
                          New Password
                        </label>
                        <Input
                          id="reset-new-pw"
                          type="password"
                          required
                          minLength={8}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="At least 8 chars with a number"
                        />
                      </div>
                    </>
                  )}

                  <Button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-[#315EF5] hover:bg-[#244CE0] text-white"
                  >
                    <KeyRound className="w-4 h-4" />
                    {loading
                      ? "Processing..."
                      : resetRequested
                        ? "Verify Code & Update Password"
                        : "Send Reset Verification Code"}
                  </Button>
                </form>
              ) : mode === "signup" ? (
                <form onSubmit={handleSignUp} className="space-y-3.5">
                  <div>
                    <label htmlFor="signup-name" className="block text-xs font-semibold text-[#172443] dark:text-white mb-1">
                      Full Name
                    </label>
                    <Input
                      id="signup-name"
                      type="text"
                      required
                      minLength={2}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Alex Rivera"
                    />
                  </div>
                  <div>
                    <label htmlFor="signup-email" className="block text-xs font-semibold text-[#172443] dark:text-white mb-1">
                      Email Address
                    </label>
                    <Input
                      id="signup-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@company.com"
                    />
                  </div>
                  <div>
                    <label htmlFor="signup-password" className="block text-xs font-semibold text-[#172443] dark:text-white mb-1">
                      Password
                    </label>
                    <div className="relative">
                      <Input
                        id="signup-password"
                        type={showPassword ? "text" : "password"}
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Create a strong password"
                        className="pr-10"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#798398] hover:text-[#172443]"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="signup-confirm" className="block text-xs font-semibold text-[#172443] dark:text-white mb-1">
                      Confirm Password
                    </label>
                    <Input
                      id="signup-confirm"
                      type={showPassword ? "text" : "password"}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                    />
                  </div>

                  {/* Live Password Verification Checklist */}
                  <div className="rounded-xl bg-[#F7F8FA] dark:bg-[#0F1629] border border-[#E2E6F0] dark:border-[#232F4F] p-3 space-y-1.5 text-[11px]">
                    {[
                      { ok: hasMinLen, text: "At least 8 characters" },
                      { ok: hasLetter, text: "Contains a letter (A-Z)" },
                      { ok: hasNumber, text: "Contains a number (0-9)" },
                      { ok: passwordsMatch, text: "Passwords match" },
                    ].map((rule) => (
                      <div
                        key={rule.text}
                        className={`flex items-center gap-1.5 ${
                          rule.ok ? "text-[#006C4C] dark:text-[#20A779]" : "text-[#798398]"
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{rule.text}</span>
                      </div>
                    ))}
                  </div>

                  <Button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-[#315EF5] hover:bg-[#244CE0] text-white"
                  >
                    <KeyRound className="w-4 h-4" />
                    {loading ? "Creating Account..." : "Create Account"}
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleSignIn} className="space-y-3.5">
                  <div>
                    <label htmlFor="login-email" className="block text-xs font-semibold text-[#172443] dark:text-white mb-1">
                      Email Address
                    </label>
                    <Input
                      id="login-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@company.com"
                    />
                  </div>
                  <div>
                    <label htmlFor="login-password" className="block text-xs font-semibold text-[#172443] dark:text-white mb-1">
                      Password
                    </label>
                    <div className="relative">
                      <Input
                        id="login-password"
                        type={showPassword ? "text" : "password"}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="pr-10"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#798398] hover:text-[#172443]"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <Button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-[#315EF5] hover:bg-[#244CE0] text-white"
                  >
                    <KeyRound className="w-4 h-4" />
                    {loading ? "Signing In..." : "Login"}
                  </Button>
                </form>
              )}

              {/* Dedicated Hackathon Judge Demo Account */}
              <div className="pt-4 border-t border-[#E2E6F0] dark:border-[#232F4F] space-y-3">
                <div className="rounded-xl border border-[#315EF5]/30 bg-[#EAF0FF]/70 dark:bg-[#1D2A4A] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#172443] dark:text-white">
                      <Sparkles className="w-3.5 h-3.5 text-[#315EF5] dark:text-[#58C8E8]" />
                      Hackathon Judge Demo Account
                    </span>
                    <Badge variant="blue">Isolated Workspace</Badge>
                  </div>
                  <div className="grid grid-cols-1 gap-1 rounded-lg bg-white dark:bg-[#172443] border border-[#E2E6F0] dark:border-[#3A4667] px-3 py-2 text-[11px] font-mono text-[#20283A] dark:text-[#EAF0FF]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#555F72] dark:text-[#A1ABC2]">Email:</span>
                      <span className="select-all font-semibold">{JUDGE_DEMO_CREDENTIALS.email}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#555F72] dark:text-[#A1ABC2]">Password:</span>
                      <span className="select-all font-semibold">{JUDGE_DEMO_CREDENTIALS.password}</span>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Button
                      type="button"
                      disabled={loading}
                      onClick={handleDemoLogin}
                      className="flex-1 bg-[#172443] hover:bg-[#315EF5] text-white"
                    >
                      <Sparkles className="w-4 h-4" />
                      {loading ? "Signing In..." : "Try Demo Account"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={loading}
                      onClick={handleFillDemoCredentials}
                      className="bg-white dark:bg-[#172443]"
                    >
                      Fill Form
                    </Button>
                  </div>
                </div>
              </div>
            </>
          )}
        </Card>
      </main>
    </div>
  );
}
