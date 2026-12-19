"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { FloatingAssistant } from "@/components/chat/FloatingAssistant";
import { useBriefStore } from "@/store/useBriefStore";
import { cn } from "@/components/ui/primitives";

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            retry: 1,
          },
        },
      })
  );

  const { toasts, dismissToast, setDarkMode } = useBriefStore();
  const pathname = usePathname();

  useEffect(() => {
    const saved = window.localStorage.getItem("briefready_theme");
    if (saved === "dark") {
      setDarkMode(true);
    }
  }, [setDarkMode]);

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      {pathname !== "/" && <FloatingAssistant />}

      {/* Toast Notifications */}
      <div className="fixed top-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              "pointer-events-auto rounded-xl border bg-surface p-3.5 shadow-soft flex items-start gap-3",
              t.variant === "error"
                ? "border-[#E87979]"
                : t.variant === "success"
                ? "border-[#27B889]"
                : "border-border"
            )}
          >
            {t.variant === "error" ? (
              <AlertCircle className="w-4 h-4 text-[#E87979] shrink-0 mt-0.5" />
            ) : t.variant === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-[#27B889] shrink-0 mt-0.5" />
            ) : (
              <Info className="w-4 h-4 text-[#4169E1] shrink-0 mt-0.5" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-ink">{t.title}</p>
              {t.description && <p className="text-xs text-ink-secondary mt-0.5">{t.description}</p>}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="text-ink-secondary hover:text-ink"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </QueryClientProvider>
  );
}
