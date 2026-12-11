"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, Moon, Sun, UserCheck, X } from "lucide-react";
import { BriefReadyLogo } from "@/components/brand/BriefReadyLogo";
import { Button, cn } from "@/components/ui/primitives";
import { AuthUser, clearAuthSession, getStoredAuthUser } from "@/lib/session";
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
  const [mobileOpen, setMobileOpen] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const { darkMode, toggleDarkMode } = useBriefStore();

  useEffect(() => {
    const sync = () => setAuthUser(getStoredAuthUser());
    sync();
    window.addEventListener("brx-auth-changed", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("brx-auth-changed", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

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
          {authUser ? (
            <div className="flex items-center gap-2">
              <Link
                href="/auth"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E6F7F1] text-[#006C4C] text-xs font-semibold"
              >
                <UserCheck className="w-3.5 h-3.5" />
                {authUser.full_name || authUser.email}
              </Link>
              <button
                type="button"
                onClick={() => clearAuthSession()}
                title="Sign Out"
                aria-label="Sign Out"
                className="w-8 h-8 rounded-lg border border-border flex items-center justify-center text-ink-secondary hover:text-[#AA3240]"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <>
              <Link href="/login">
                <Button variant="ghost" size="sm">
                  Login
                </Button>
              </Link>
              <Link href="/signup">
                <Button variant="outline" size="sm">
                  Sign Up
                </Button>
              </Link>
            </>
          )}
          <Link href="/analyze">
            <Button variant="primary" size="sm">
              New Analysis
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
            {!authUser && (
              <div className="grid grid-cols-2 gap-2">
                <Link href="/login" onClick={() => setMobileOpen(false)}>
                  <Button variant="outline" className="w-full">
                    Login
                  </Button>
                </Link>
                <Link href="/signup" onClick={() => setMobileOpen(false)}>
                  <Button variant="outline" className="w-full">
                    Sign Up
                  </Button>
                </Link>
              </div>
            )}
            <Link href="/dashboard" onClick={() => setMobileOpen(false)}>
              <Button variant="outline" className="w-full">
                Workspace
              </Button>
            </Link>
            <Link href="/analyze" onClick={() => setMobileOpen(false)}>
              <Button variant="primary" className="w-full">
                New Analysis
              </Button>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
