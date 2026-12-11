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
  MailCheck,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { BriefReadyLogo } from "@/components/brand/BriefReadyLogo";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { PublicNav } from "@/components/layout/PublicNav";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import {
  AuthUser,
  clearAuthSession,
  getStoredAuthToken,
  getStoredAuthUser,
  getSupabaseClient,
  setAuthSession,
} from "@/lib/session";
import { useBriefStore } from "@/store/useBriefStore";

export type AuthMode = "signin" | "signup" | "verify" | "reset";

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

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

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
      router.push("/dashboard");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not sign in.";
      setErrorMsg(msg);
      if (msg.toLowerCase().includes("not verified")) {
        setMode("verify");
      }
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
      setInAppCodeNotice(res.verification_code || null);
      setVerificationCode("");
      setMode("verify");
      pushToast({
        title: "Verification required",
        description: res.message,
        variant: "success",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not create account.";
      setErrorMsg(msg);
      pushToast({ title: "Sign-up failed", description: msg, variant: "error" });
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await api.verifyEmail({
        email: email.trim(),
        code: verificationCode.trim(),
      });
      setAuthSession(res.access_token, res.user);
      setActiveUser(res.user);
      setInAppCodeNotice(null);
      pushToast({
        title: "Email verified",
        description: res.message,
        variant: "success",
      });
      router.push("/dashboard");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Verification failed.";
      setErrorMsg(msg);
      pushToast({ title: "Verification error", description: msg, variant: "error" });
    } finally {
      setLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (!email.trim()) return;
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await api.resendVerificationCode(email.trim());
      setInAppCodeNotice(res.verification_code || null);
      pushToast({ title: "Code refreshed", description: res.message, variant: "success" });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not resend code.";
      setErrorMsg(msg);
      pushToast({ title: "Resend failed", description: msg, variant: "error" });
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

  const handleSignOut = async () => {
    clearAuthSession();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setActiveUser(null);
    pushToast({ title: "Signed out", variant: "default" });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] dark:bg-[#0F1629]">
      <PublicNav />
      <main className="flex-1 max-w-md mx-auto w-full px-4 py-12 space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center gap-2 mb-1">
            <BriefReadyLogo size={32} />
            <Badge variant="blue">Verified Accounts</Badge>
          </div>
          <h1 className="font-heading font-bold text-3xl text-[#172443] dark:text-white">
            {mode === "signup"
              ? "Create Your Account"
              : mode === "verify"
                ? "Verify Your Email"
                : mode === "reset"
                  ? "Reset Password"
                  : "Sign In to BriefReady X"}
          </h1>
          <p className="text-sm text-[#555F72] dark:text-[#A1ABC2]">
            {mode === "verify"
              ? "Enter the 6-digit verification code to activate your account."
              : "Protect and sync your project briefs across sessions."}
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
                <Link href="/dashboard">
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
                      mode === tab.id || (mode === "verify" && tab.id === "signup")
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

              {mode === "verify" ? (
                <form onSubmit={handleVerifyEmail} className="space-y-4">
                  <div className="rounded-xl bg-[#EAF0FF] border border-[#C4C5D8] p-3.5 text-xs text-[#172443] space-y-1">
                    <p className="font-semibold flex items-center gap-1.5">
                      <MailCheck className="w-4 h-4 text-[#315EF5]" />
                      Email Verification Pending
                    </p>
                    <p className="text-[#555F72]">
                      Verifying <strong>{email}</strong>
                    </p>
                  </div>

                  {inAppCodeNotice && (
                    <div className="rounded-xl bg-[#E6F7F1] border border-[#20A779] p-3.5 text-xs text-[#003826] flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold">Your 6-digit verification code:</p>
                        <p className="font-mono text-base font-bold tracking-widest mt-0.5">
                          {inAppCodeNotice}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setVerificationCode(inAppCodeNotice)}
                        className="bg-white border-[#20A779] text-[#006C4C]"
                      >
                        Auto-fill
                      </Button>
                    </div>
                  )}

                  <div>
                    <label htmlFor="verify-otp" className="block text-xs font-semibold text-[#172443] dark:text-white mb-1">
                      6-Digit Verification Code
                    </label>
                    <Input
                      id="verify-otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={verificationCode}
                      onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ""))}
                      placeholder="123456"
                      className="font-mono tracking-[0.25em] text-center text-base"
                    />
                  </div>

                  <Button
                    type="submit"
                    disabled={loading || verificationCode.length !== 6}
                    className="w-full bg-[#315EF5] hover:bg-[#244CE0] text-white"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    {loading ? "Verifying..." : "Verify & Continue"}
                  </Button>

                  <div className="flex items-center justify-between text-xs pt-1">
                    <button
                      type="button"
                      onClick={handleResendCode}
                      disabled={loading}
                      className="inline-flex items-center gap-1 text-[#315EF5] font-semibold hover:underline"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Resend Code
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode("signup")}
                      className="text-[#555F72] hover:text-[#172443]"
                    >
                      Change email
                    </button>
                  </div>
                </form>
              ) : mode === "reset" ? (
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
                    {loading ? "Creating Account..." : "Sign Up & Send Verification Code"}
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

              <div className="pt-2 border-t border-[#E2E6F0] dark:border-[#232F4F] space-y-2.5">
                <Link href="/dashboard" className="block">
                  <Button
                    type="button"
                    variant="secondary"
                    className="w-full bg-[#172443] hover:bg-[#315EF5] text-white"
                  >
                    Continue to Workspace (Guest Mode) <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              </div>
            </>
          )}
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
