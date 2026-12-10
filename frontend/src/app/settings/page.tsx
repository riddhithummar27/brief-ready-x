"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Moon, Sun } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button, Card } from "@/components/ui/primitives";
import { useBriefStore } from "@/store/useBriefStore";

export default function SettingsPage() {
  const { darkMode, setDarkMode } = useBriefStore();

  return (
    <AppShell
      title="Settings"
      subtitle="Appearance and workspace preferences"
    >
      <div className="max-w-3xl mx-auto space-y-5">
        <Card className="p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {darkMode ? (
              <Moon className="w-5 h-5 text-[#58C8E8]" />
            ) : (
              <Sun className="w-5 h-5 text-[#E9A23B]" />
            )}
            <div>
              <h2 className="font-headline font-bold text-base text-[#172443] dark:text-white">
                Interface Theme
              </h2>
              <p className="text-xs text-[#555F72] dark:text-[#A1ABC2]">
                Switch between light mode (#F7F8FA) and navy dark mode.
              </p>
            </div>
          </div>
          <Button variant="outline" onClick={() => setDarkMode(!darkMode)}>
            {darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
          </Button>
        </Card>

        <Card className="p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-headline font-bold text-base text-[#172443] dark:text-white">
              Workspace Shortcuts
            </h2>
            <p className="text-xs text-[#555F72] dark:text-[#A1ABC2]">
              Start a new requirement analysis or review existing project briefs.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/projects">
              <Button size="sm" variant="outline">
                All Projects
              </Button>
            </Link>
            <Link href="/analyze">
              <Button size="sm">
                New Analysis <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
