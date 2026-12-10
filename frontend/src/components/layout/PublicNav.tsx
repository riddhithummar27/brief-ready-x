"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, Moon, Sun, X, Zap } from "lucide-react";
import { BriefReadyLogo } from "@/components/brand/BriefReadyLogo";
import { Button, cn } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { useBriefStore } from "@/store/useBriefStore";

const NAV_LINKS = [
  { href: "/features", label: "Features" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
  { href: "/dashboard", label: "Workspace" },
];

export function PublicNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const { darkMode, toggleDarkMode, setActiveProjectId, pushToast } = useBriefStore();

  const handleTryDemo = async () => {
    try {
      setDemoLoading(true);
      const detail = await api.loadDemoProject();
      setActiveProjectId(detail.project.id);
      router.push(`/projects/${detail.project.id}`);
    } catch (err) {
      pushToast({
        title: "Could not load Live Demo",
        description: err instanceof Error ? err.message : "Backend API may be offline.",
        variant: "error",
      });
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E6F0] dark:border-[#232F4F] bg-white/95 dark:bg-[#172443]/95 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5 group">
          <BriefReadyLogo size={28} />
          <div>
            <span className="font-heading font-bold text-lg text-[#172443] dark:text-white tracking-tight">
              BriefReady <span className="text-[#315EF5]">X</span>
            </span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "px-3.5 py-2 rounded-lg text-sm font-medium transition-colors",
                pathname === item.href
                  ? "bg-[#EAF0FF] text-[#315EF5]"
                  : "text-[#555F72] hover:text-[#172443] hover:bg-[#EAF0FF]/60 dark:hover:bg-[#1D2A4A]"
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label="Toggle color theme"
            className="w-9 h-9 rounded-xl border border-border flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-[#F1F4FA] dark:hover:bg-[#1D2B4A]"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <Link href="/auth">
            <Button variant="ghost" size="sm">
              Sign In
            </Button>
          </Link>
          <Button variant="outline" size="sm" onClick={handleTryDemo} disabled={demoLoading}>
            <Zap className="w-3.5 h-3.5 text-[#4169E1]" />
            {demoLoading ? "Loading Demo..." : "Try Live Demo"}
          </Button>
          <Link href="/analyze">
            <Button variant="primary" size="sm">
              Start From Scratch
            </Button>
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="md:hidden w-9 h-9 rounded-xl border border-border flex items-center justify-center text-ink"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-border bg-surface px-4 py-4 space-y-2">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2 rounded-xl text-sm font-medium text-ink hover:bg-[#F1F4FA] dark:hover:bg-[#1D2B4A]"
            >
              {item.label}
            </Link>
          ))}
          <div className="pt-2 flex flex-col gap-2">
            <Button variant="outline" onClick={handleTryDemo} disabled={demoLoading}>
              {demoLoading ? "Loading Demo..." : "Try Live Demo"}
            </Button>
            <Link href="/analyze" onClick={() => setMobileOpen(false)}>
              <Button variant="primary" className="w-full">
                Start From Scratch
              </Button>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
