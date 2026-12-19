"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bot,
  FilePlus2,
  FolderOpen,
  History,
  HelpCircle,
  Layers,
  LayoutDashboard,
  Loader2,
  LogIn,
  LogOut,
  Mail,
  Menu,
  Moon,
  RotateCcw,
  Settings,
  Share2,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Sun,
  UserCheck,
  X,
} from "lucide-react";
import { BriefReadyLogo } from "@/components/brand/BriefReadyLogo";
import { api } from "@/lib/api";
import { JUDGE_DEMO_CREDENTIALS } from "@/lib/demoScenarios";
import {
  AuthUser,
  clearAuthSession,
  getStoredAuthUser,
  hasAuthenticatedSession,
} from "@/lib/session";
import { useBriefStore } from "@/store/useBriefStore";
import { cn } from "@/components/ui/primitives";

export function AppShell({
  children,
  projectId,
  title,
  subtitle,
  actions,
}: {
  children: React.ReactNode;
  projectId?: string;
  projectName?: string;
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const routerRef = useRef(router);
  routerRef.current = router;
  const pathname = usePathname();
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [isAuthed, setIsAuthed] = useState(false);
  const [resettingDemo, setResettingDemo] = useState(false);
  useEffect(() => {
    let active = true;
    const redirect = () => {
      const target = pathname && pathname !== "/" ? pathname : "/dashboard";
      routerRef.current.replace(`/login?next=${encodeURIComponent(target)}`);
    };
    const sync = async () => {
      const ok = hasAuthenticatedSession();
      setIsAuthed(ok);
      setAuthUser(getStoredAuthUser());
      if (ok) {
        setAuthChecked(true);
        return;
      }
      setAuthChecked(false);
      if (active) {
        setAuthChecked(true);
        redirect();
      }
    };
    void sync();
    window.addEventListener("brx-auth-changed", sync);
    window.addEventListener("storage", sync);
    return () => {
      active = false;
      window.removeEventListener("brx-auth-changed", sync);
      window.removeEventListener("storage", sync);
    };
  }, [pathname, projectId]);
  const {
    activeProjectId,
    darkMode,
    toggleDarkMode,
    mobileNavOpen,
    setMobileNavOpen,
    setChatOpen,
  } = useBriefStore();

  const { data: projectsData } = useQuery({
    queryKey: ["projects"],
    queryFn: () =>
      typeof api?.listProjects === "function"
        ? api.listProjects()
        : Promise.resolve({ projects: [], session_id: "" }),
    enabled: authChecked && isAuthed,
    staleTime: 30_000,
  });

  const projects = projectsData?.projects || [];
  const targetProjectId = projectId || activeProjectId || projects[0]?.id || null;
  const unresolvedTotal = projects.reduce(
    (acc, p) => acc + (p.unresolved_questions_count ?? 0),
    0
  );

  const navItems = [
    {
      href: "/dashboard",
      label: "Overview",
      icon: LayoutDashboard,
      match: (p: string) => p === "/dashboard",
    },
    {
      href: "/analyze",
      label: "New Analysis",
      icon: FilePlus2,
      match: (p: string) => p.startsWith("/analyze"),
    },
    {
      href: "/scenarios",
      label: "Demo Scenarios",
      icon: Sparkles,
      match: (p: string) => p === "/scenarios",
    },
    {
      href: "/projects",
      label: "All Projects",
      icon: FolderOpen,
      match: (p: string) => p === "/projects",
    },
    {
      href: targetProjectId ? `/projects/${targetProjectId}/questions` : "/projects",
      label: "Clarification Center",
      icon: HelpCircle,
      badge: unresolvedTotal > 0 ? unresolvedTotal : undefined,
      match: (p: string) => p.includes("/questions"),
    },
    {
      href: targetProjectId ? `/projects/${targetProjectId}/decisions` : "/projects",
      label: "Decision History",
      icon: History,
      match: (p: string) => p.includes("/decisions"),
    },
    {
      href: targetProjectId ? `/projects/${targetProjectId}/send-mail` : "/projects",
      label: "Send Client Mail",
      icon: Mail,
      match: (p: string) => p.includes("/send-mail"),
    },
    {
      href: targetProjectId ? `/projects/${targetProjectId}/blueprint` : "/projects",
      label: "Blueprint & Roadmap",
      icon: Layers,
      match: (p: string) => p.includes("/blueprint"),
    },
    {
      href: targetProjectId ? `/projects/${targetProjectId}/risks` : "/projects",
      label: "ScopeShield",
      icon: Shield,
      match: (p: string) => p.includes("/risks") || p.includes("/scope-creep"),
    },
    {
      href: targetProjectId ? `/projects/${targetProjectId}/impact` : "/projects",
      label: "What-If Simulator",
      icon: SlidersHorizontal,
      match: (p: string) => p.includes("/impact"),
    },
    {
      href: targetProjectId ? `/projects/${targetProjectId}/export` : "/projects",
      label: "Export Center",
      icon: Share2,
      match: (p: string) => p.includes("/export"),
    },
    {
      href: "/settings",
      label: "Settings",
      icon: Settings,
      match: (p: string) => p === "/settings",
    },
  ];

  const renderSidebarInner = (onNavigate?: () => void) => (
    <div className="flex flex-col justify-between h-full p-6 gap-8">
      <div className="flex flex-col gap-8">
        <div className="flex items-center justify-between">
          <Link href="/" onClick={onNavigate} className="flex items-center gap-2.5">
            <BriefReadyLogo size={28} />
            <span className="font-headline font-bold text-lg text-[#172443] dark:text-white tracking-tight">
              BriefReady <span className="text-[#315EF5]">X</span>
            </span>
          </Link>
          {onNavigate && (
            <button
              type="button"
              onClick={onNavigate}
              aria-label="Close navigation"
              className="lg:hidden p-1.5 rounded-lg text-[#555F72] hover:text-[#172443] dark:text-[#A1ABC2]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <nav aria-label="Workspace" className="flex flex-col gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.match(pathname);
            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-colors duration-150",
                  active
                    ? "bg-[#EAF0FF] text-[#172443] dark:bg-[#23335A] dark:text-white"
                    : "text-[#555F72] dark:text-[#A1ABC2] hover:bg-[#F1F4FA] dark:hover:bg-[#1D2A4A] hover:text-[#172443] dark:hover:text-white"
                )}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={cn(
                      "w-4 h-4 shrink-0",
                      active ? "text-[#315EF5] dark:text-[#58C8E8]" : "text-current"
                    )}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === "number" && (
                  <span className="font-mono text-xs bg-[#FFF5E5] text-[#845400] dark:bg-[#462A00] dark:text-[#F4C16A] px-2 py-0.5 rounded-full tabular-nums">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="pt-6 border-t border-[#E2E6F0] dark:border-[#232F4F] flex flex-col gap-2.5">
        {authUser ? (
          <div className="rounded-lg bg-[#E6F7F1] dark:bg-[#1D2A4A] border border-[#20A779]/40 px-3 py-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#006C4C] dark:text-[#20A779] flex items-center gap-1 truncate">
                <UserCheck className="w-3.5 h-3.5 shrink-0" />
                {authUser.full_name || authUser.email}
              </p>
              <p className="text-[10px] text-[#555F72] dark:text-[#A1ABC2] truncate">
                {authUser.email?.toLowerCase() === JUDGE_DEMO_CREDENTIALS.email
                  ? "Judge Demo Workspace"
                  : "Verified Account"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => clearAuthSession()}
              title="Sign Out"
              aria-label="Sign Out"
              className="p-1 rounded hover:bg-white/60 text-[#AA3240]"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-1.5">
            <Link
              href="/login"
              onClick={onNavigate}
              className="h-8 rounded-lg border border-[#C4C5D8] dark:border-[#3A4667] bg-white dark:bg-[#1D2A4A] hover:bg-[#EAF0FF] text-[#172443] dark:text-white text-xs font-semibold flex items-center justify-center gap-1"
            >
              <LogIn className="w-3.5 h-3.5 text-[#315EF5]" /> Login
            </Link>
            <Link
              href="/signup"
              onClick={onNavigate}
              className="h-8 rounded-lg bg-[#315EF5] hover:bg-[#244CE0] text-white text-xs font-semibold flex items-center justify-center"
            >
              Sign Up
            </Link>
          </div>
        )}
        {authUser?.email?.toLowerCase() === JUDGE_DEMO_CREDENTIALS.email && (
          <button
            type="button"
            disabled={resettingDemo}
            onClick={async () => {
              setResettingDemo(true);
              try {
                await api.resetDemoData();
                await queryClient.invalidateQueries({ queryKey: ["projects"] });
                onNavigate?.();
                router.push("/scenarios");
              } finally {
                setResettingDemo(false);
              }
            }}
            className="w-full h-8 rounded-lg border border-[#315EF5]/35 bg-[#EAF0FF] dark:bg-[#23335A] text-[#172443] dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#315EF5] hover:text-white transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {resettingDemo ? "Resetting Demo..." : "Reset Demo Data"}
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            onNavigate?.();
            setChatOpen(true);
          }}
          className="mt-1 w-full h-9 rounded-lg border border-[#C4C5D8] dark:border-[#3A4667] bg-white dark:bg-[#1D2A4A] hover:bg-[#EAF0FF] text-[#172443] dark:text-white text-xs font-semibold transition flex items-center justify-center gap-1.5"
        >
          <Bot className="w-3.5 h-3.5 text-[#315EF5]" /> Ask BriefReady Assistant
        </button>
      </div>
    </div>
  );

  if (!authChecked || !isAuthed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F8FA] dark:bg-[#0F1629] text-[#555F72] dark:text-[#A1ABC2]">
        <div className="flex items-center gap-2.5 text-sm font-medium">
          <Loader2 className="w-4 h-4 animate-spin text-[#315EF5]" />
          <span>Redirecting to login...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F7F8FA] dark:bg-[#0F1629] text-[#20283A] dark:text-[#F7F8FA]">
      {/* Mobile Top Bar */}
      <header className="lg:hidden bg-white dark:bg-[#172443] border-b border-[#E2E6F0] dark:border-[#232F4F] px-4 py-3 flex items-center justify-between gap-2 sticky top-0 z-30">
        <div className="flex items-center gap-2 min-w-0">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <BriefReadyLogo size={26} />
            <span className="font-headline font-bold text-base text-[#172443] dark:text-white">
              BriefReady <span className="text-[#315EF5]">X</span>
            </span>
          </Link>
          {title && (
            <span className="text-xs font-semibold text-[#555F72] dark:text-[#A1ABC2] truncate border-l border-[#E2E6F0] dark:border-[#3A4667] pl-2">
              {title}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label="Toggle theme"
            className="w-9 h-9 rounded-lg border border-[#E2E6F0] dark:border-[#3A4667] flex items-center justify-center text-[#555F72] dark:text-[#A1ABC2]"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open navigation"
            className="w-9 h-9 rounded-lg border border-[#E2E6F0] dark:border-[#3A4667] text-[#172443] dark:text-white flex items-center justify-center"
          >
            <Menu className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Persistent Left Sidebar (Desktop) */}
      <aside className="hidden lg:flex lg:w-64 shrink-0 flex-col bg-white dark:bg-[#172443] border-r border-[#E2E6F0] dark:border-[#232F4F] sticky top-0 h-screen z-20">
        {renderSidebarInner()}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#172443]/40" onClick={() => setMobileNavOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[85vw] bg-white dark:bg-[#172443] h-full border-r border-[#E2E6F0] dark:border-[#232F4F]">
            {renderSidebarInner(() => setMobileNavOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Workspace Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {(title || actions) && (
          <header className="hidden lg:flex sticky top-0 z-20 h-16 border-b border-[#E2E6F0] dark:border-[#232F4F] bg-white/95 dark:bg-[#172443]/95 backdrop-blur-md px-8 items-center justify-between gap-4">
            <div className="min-w-0">
              {title && (
                <h1 className="font-headline font-bold text-lg text-[#172443] dark:text-white truncate">
                  {title}
                </h1>
              )}
              {subtitle && (
                <p className="text-xs text-[#798398] dark:text-[#A1ABC2] truncate">{subtitle}</p>
              )}
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              {actions}
              <button
                type="button"
                onClick={toggleDarkMode}
                aria-label="Toggle theme"
                className="w-9 h-9 rounded-lg border border-[#E2E6F0] dark:border-[#3A4667] bg-[#F7F8FA] dark:bg-[#1D2A4A] flex items-center justify-center text-[#555F72] dark:text-[#A1ABC2] hover:text-[#172443] dark:hover:text-white transition"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setChatOpen(true)}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[#C4C5D8] dark:border-[#3A4667] bg-[#EAF0FF] dark:bg-[#23335A] hover:bg-[#315EF5] hover:text-white text-xs font-semibold text-[#172443] dark:text-white transition"
              >
                <Bot className="w-3.5 h-3.5" /> Ask Assistant
              </button>
            </div>
          </header>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
