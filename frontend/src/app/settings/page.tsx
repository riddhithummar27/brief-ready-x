"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, KeyRound, Mail, Moon, Sun, UserRound } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { getStoredAuthToken, setAuthSession } from "@/lib/session";
import { useBriefStore } from "@/store/useBriefStore";

const fieldClass = "w-full rounded-lg border border-[#D8DEEA] bg-white px-3 py-2 text-sm text-[#172443] outline-none transition focus:border-[#315EF5] focus:ring-2 focus:ring-[#315EF5]/10 dark:border-[#344362] dark:bg-[#101B32] dark:text-white";
const labelClass = "mb-1 block text-xs font-medium text-[#555F72] dark:text-[#A1ABC2]";

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const { darkMode, setDarkMode, pushToast } = useBriefStore();
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [profilePassword, setProfilePassword] = useState("");
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState("");

  const [newEmail, setNewEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [emailStepStarted, setEmailStepStarted] = useState(false);
  const [emailDeliveryMode, setEmailDeliveryMode] = useState<"email" | "in_app" | null>(null);
  const [fallbackCode, setFallbackCode] = useState("");
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailMessage, setEmailMessage] = useState("");
  const [emailError, setEmailError] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const accountQuery = useQuery({ queryKey: ["account-profile"], queryFn: api.getCurrentUser });
  const user = accountQuery.data?.user;

  useEffect(() => {
    if (!user) return;
    setFullName(user.full_name || "");
    setUsername(user.username || "");
    setNewEmail(user.pending_email || user.email || "");
  }, [user]);

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setProfileError("");
    setProfileMessage("");
    setProfileBusy(true);
    try {
      const result = await api.updateAccountProfile({
        full_name: fullName.trim(),
        username: username.trim(),
        current_password: profilePassword,
      });
      setAuthSession(result.access_token, result.user);
      queryClient.setQueryData(["account-profile"], { user: result.user });
      setProfilePassword("");
      setProfileMessage("Your profile has been updated.");
      pushToast({ title: "Profile updated", variant: "success" });
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : "Could not update your profile.");
    } finally {
      setProfileBusy(false);
    }
  };

  const startEmailChange = async (event: React.FormEvent) => {
    event.preventDefault();
    setEmailError("");
    setEmailMessage("");
    setEmailBusy(true);
    try {
      const result = await api.startAccountEmailChange({ new_email: newEmail.trim(), current_password: emailPassword });
      setEmailStepStarted(true);
      setEmailDeliveryMode(result.delivery_mode);
      setFallbackCode(result.verification_code || "");
      setEmailPassword("");
      setEmailMessage(result.message);
      queryClient.setQueryData(["account-profile"], { user: result.user });
    } catch (err) {
      setEmailError(err instanceof Error ? err.message : "Could not start email change.");
    } finally {
      setEmailBusy(false);
    }
  };

  const confirmEmailChange = async (event: React.FormEvent) => {
    event.preventDefault();
    setEmailError("");
    setEmailBusy(true);
    try {
      const result = await api.confirmAccountEmailChange(emailCode.trim());
      setAuthSession(result.access_token, result.user);
      queryClient.setQueryData(["account-profile"], { user: result.user });
      setEmailStepStarted(false);
      setEmailCode("");
      setFallbackCode("");
      setEmailDeliveryMode(null);
      setEmailMessage(result.message);
      pushToast({ title: "Email updated", variant: "success" });
    } catch (err) {
      setEmailError(err instanceof Error ? err.message : "Could not verify the new email.");
    } finally {
      setEmailBusy(false);
    }
  };

  const savePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setPasswordError("");
    setPasswordMessage("");
    if (newPassword !== confirmPassword) {
      setPasswordError("The new passwords do not match.");
      return;
    }
    setPasswordBusy(true);
    try {
      const result = await api.changeAccountPassword({ current_password: currentPassword, new_password: newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMessage(result.message);
      pushToast({ title: "Password changed", variant: "success" });
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "Could not change your password.");
    } finally {
      setPasswordBusy(false);
    }
  };

  return (
    <AppShell title="Settings" subtitle="Account details, security, and workspace preferences">
      <div className="mx-auto max-w-3xl space-y-5">
        <Card className="space-y-4 p-6">
          <div className="flex items-center gap-3 border-b border-border pb-4">
            <UserRound className="h-5 w-5 text-[#315EF5]" />
            <div>
              <h2 className="font-headline text-base font-bold text-[#172443] dark:text-white">Account profile</h2>
              <p className="text-xs text-[#555F72] dark:text-[#A1ABC2]">Change your name and username.</p>
            </div>
          </div>
          {accountQuery.isLoading ? <p className="text-sm text-ink-secondary">Loading account details…</p> : !user ? (
            <p role="alert" className="text-sm text-[#AA3240]">{accountQuery.error instanceof Error ? accountQuery.error.message : "Sign in to manage your account."}</p>
          ) : (
            <form onSubmit={saveProfile} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label><span className={labelClass}>Display name</span><input required minLength={2} maxLength={120} className={fieldClass} value={fullName} onChange={(e) => setFullName(e.target.value)} /></label>
                <label><span className={labelClass}>Username</span><div className="flex items-center rounded-lg border border-[#D8DEEA] bg-white pl-3 focus-within:border-[#315EF5] dark:border-[#344362] dark:bg-[#101B32]"><span className="text-sm text-[#8B95A8]">@</span><input required minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" className="w-full bg-transparent px-2 py-2 text-sm text-[#172443] outline-none dark:text-white" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="yourname" /></div><span className="mt-1 block text-[11px] text-ink-secondary">3–24 letters, numbers, or underscores.</span></label>
              </div>
              <label className="block max-w-md"><span className={labelClass}>Current password to save profile changes</span><input required type="password" autoComplete="current-password" className={fieldClass} value={profilePassword} onChange={(e) => setProfilePassword(e.target.value)} /></label>
              {profileError && <p role="alert" className="text-sm text-[#AA3240]">{profileError}</p>}
              {profileMessage && <p role="status" className="text-sm text-[#16845F]">{profileMessage}</p>}
              <div className="flex items-center justify-between gap-3"><p className="text-xs text-ink-secondary">Signed in as {user.email}</p><Button type="submit" disabled={profileBusy || !getStoredAuthToken()}>{profileBusy ? "Saving…" : "Save profile"}</Button></div>
            </form>
          )}
        </Card>

        <Card className="space-y-4 p-6">
          <div className="flex items-center gap-3 border-b border-border pb-4">
            <Mail className="h-5 w-5 text-[#315EF5]" />
            <div>
              <h2 className="font-headline text-base font-bold text-[#172443] dark:text-white">Email address</h2>
              <p className="text-xs text-[#555F72] dark:text-[#A1ABC2]">A code is sent to the new address. Your sign-in email changes after verification.</p>
            </div>
          </div>
          {user && <div className="space-y-2"><div className="flex flex-wrap items-center gap-2 text-sm"><span className="font-medium text-ink">{user.email}</span><Badge variant={user.email_verified ? "mint" : "amber"}>{user.email_verified ? "VERIFIED" : "UNVERIFIED"}</Badge></div>{user.pending_email && <p className="text-xs text-[#845400]">Email change awaiting verification: <span className="font-medium">{user.pending_email}</span></p>}</div>}
          {!emailStepStarted ? (
            <form onSubmit={startEmailChange} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <label><span className={labelClass}>New email</span><input required type="email" maxLength={200} className={fieldClass} value={newEmail} onChange={(e) => setNewEmail(e.target.value)} /></label>
              <label><span className={labelClass}>Current password</span><input required type="password" autoComplete="current-password" className={fieldClass} value={emailPassword} onChange={(e) => setEmailPassword(e.target.value)} /></label>
              <Button type="submit" disabled={emailBusy || !user}>{emailBusy ? "Sending…" : "Verify new email"}</Button>
            </form>
          ) : (
            <form onSubmit={confirmEmailChange} className="space-y-3">
              <p className="text-sm text-ink-secondary">{emailMessage}</p>
              {emailDeliveryMode === "in_app" && fallbackCode && <p className="rounded-lg bg-[#FFF5E5] px-3 py-2 font-mono text-sm text-[#845400]">Verification code: {fallbackCode}</p>}
              <div className="flex flex-wrap gap-3"><input required inputMode="numeric" autoComplete="one-time-code" maxLength={6} className={`${fieldClass} max-w-48`} placeholder="6-digit code" value={emailCode} onChange={(e) => setEmailCode(e.target.value.replace(/\D/g, ""))} /><Button type="submit" disabled={emailBusy}>{emailBusy ? "Verifying…" : "Confirm email"}</Button><Button type="button" variant="outline" onClick={() => { setEmailStepStarted(false); setEmailError(""); }}>Cancel</Button></div>
            </form>
          )}
          {emailError && <p role="alert" className="text-sm text-[#AA3240]">{emailError}</p>}
          {emailMessage && !emailStepStarted && <p role="status" className="text-sm text-[#16845F]">{emailMessage}</p>}
        </Card>

        <Card className="space-y-4 p-6">
          <div className="flex items-center gap-3 border-b border-border pb-4"><KeyRound className="h-5 w-5 text-[#315EF5]" /><div><h2 className="font-headline text-base font-bold text-[#172443] dark:text-white">Password</h2><p className="text-xs text-[#555F72] dark:text-[#A1ABC2]">Use at least 8 characters with letters and a number.</p></div></div>
          <form onSubmit={savePassword} className="grid gap-3 sm:grid-cols-2">
            <label className="sm:col-span-2"><span className={labelClass}>Current password</span><input required type="password" autoComplete="current-password" className={fieldClass} value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} /></label>
            <label><span className={labelClass}>New password</span><input required minLength={8} type="password" autoComplete="new-password" className={fieldClass} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} /></label>
            <label><span className={labelClass}>Confirm new password</span><input required minLength={8} type="password" autoComplete="new-password" className={fieldClass} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} /></label>
            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3">{passwordError ? <p role="alert" className="text-sm text-[#AA3240]">{passwordError}</p> : <p role="status" className="text-sm text-[#16845F]">{passwordMessage}</p>}<Button type="submit" disabled={passwordBusy}>{passwordBusy ? "Updating…" : "Change password"}</Button></div>
          </form>
        </Card>

        <Card className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div className="flex items-center gap-3">{darkMode ? <Moon className="h-5 w-5 text-[#58C8E8]" /> : <Sun className="h-5 w-5 text-[#E9A23B]" />}<div><h2 className="font-headline text-base font-bold text-[#172443] dark:text-white">Interface theme</h2><p className="text-xs text-[#555F72] dark:text-[#A1ABC2]">Switch between the light and navy themes.</p></div></div>
          <Button variant="outline" onClick={() => setDarkMode(!darkMode)}>{darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}</Button>
        </Card>

        <Card className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div><h2 className="font-headline text-base font-bold text-[#172443] dark:text-white">Workspace shortcuts</h2><p className="text-xs text-[#555F72] dark:text-[#A1ABC2]">Start a requirement analysis or review existing project briefs.</p></div>
          <div className="flex items-center gap-2"><Link href="/projects"><Button size="sm" variant="outline">All Projects</Button></Link><Link href="/analyze"><Button size="sm">New Analysis <ArrowRight className="h-3.5 w-3.5" /></Button></Link></div>
        </Card>
      </div>
    </AppShell>
  );
}
