"use client";

import React from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { PriorityLevel, RequirementClassification } from "@/types/brief";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger" | "mint";
  size?: "sm" | "md" | "lg";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", children, ...props }, ref) => {
    const variants: Record<string, string> = {
      primary:
        "bg-[#315EF5] hover:bg-[#172443] text-white shadow-sm focus-visible:ring-2 focus-visible:ring-[#315EF5]",
      secondary:
        "bg-[#172443] hover:bg-[#23335A] text-white dark:bg-[#6B89FF] dark:hover:bg-[#315EF5]",
      outline:
        "border border-[#C4C5D8] bg-white hover:bg-[#EAF0FF] text-[#172443] dark:border-[#3A4667] dark:bg-[#172443] dark:hover:bg-[#1D2A4A] dark:text-[#F7F8FA]",
      ghost: "hover:bg-[#EAF0FF] dark:hover:bg-[#1D2A4A] text-[#20283A] dark:text-[#F7F8FA]",
      danger: "bg-[#E45D68] hover:bg-[#AA3240] text-white",
      mint: "bg-[#20A779] hover:bg-[#006C4C] text-white",
    };
    const sizes: Record<string, string> = {
      sm: "h-8 px-3 text-xs rounded-lg gap-1.5",
      md: "h-10 px-4 text-sm rounded-xl gap-2",
      lg: "h-12 px-6 text-base rounded-xl gap-2.5",
    };
    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center font-medium transition-all duration-150 disabled:opacity-50 disabled:pointer-events-none select-none",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";

export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl bg-surface border border-border shadow-card transition-colors",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function Badge({
  className,
  variant = "neutral",
  children,
}: {
  className?: string;
  variant?: "neutral" | "blue" | "violet" | "mint" | "amber" | "coral" | "navy";
  children: React.ReactNode;
}) {
  const styles: Record<string, string> = {
    neutral: "bg-[#F1F4FA] text-[#20283A] border-[#E2E6F0] dark:bg-[#1D2A4A] dark:text-[#F7F8FA] dark:border-[#3A4667]",
    blue: "bg-[#EAF0FF] text-[#315EF5] border-[#315EF5]/25 dark:bg-[#172443] dark:text-[#6B89FF]",
    violet: "bg-[#A99AFB]/15 text-[#5A45C8] border-[#A99AFB]/35 dark:text-[#C9BFFF]",
    mint: "bg-[#E6F7F1] text-[#006C4C] border-[#20A779]/30 dark:bg-[#003826]/60 dark:text-[#58E0AF]",
    amber: "bg-[#FFF5E5] text-[#845400] border-[#E9A23B]/35 dark:bg-[#462A00]/60 dark:text-[#F4C16A]",
    coral: "bg-[#FFEDEC] text-[#AA3240] border-[#E45D68]/35 dark:bg-[#680018]/60 dark:text-[#FF9AA2]",
    navy: "bg-[#172443] text-white border-[#23335A]",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium font-mono",
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function ClassificationBadge({ classification }: { classification: RequirementClassification }) {
  const map: Record<RequirementClassification, { label: string; variant: "mint" | "amber" | "violet" | "coral" }> = {
    confirmed: { label: "CONFIRMED", variant: "mint" },
    unclear: { label: "UNCLEAR", variant: "amber" },
    missing: { label: "MISSING", variant: "violet" },
    assumption: { label: "ASSUMPTION", variant: "violet" },
    contradictory: { label: "CONTRADICTORY", variant: "coral" },
  };
  const item = map[classification] || map.unclear;
  return <Badge variant={item.variant}>{item.label}</Badge>;
}

export function PriorityBadge({ priority }: { priority: PriorityLevel | string }) {
  const p = priority.toLowerCase();
  const variant =
    p === "critical" ? "coral" : p === "high" ? "amber" : p === "medium" ? "blue" : "neutral";
  return <Badge variant={variant}>{priority.toUpperCase()}</Badge>;
}

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "w-full h-10 rounded-xl border border-[#C4C5D8] dark:border-[#3A4667] bg-surface px-3.5 text-sm text-ink placeholder:text-ink-secondary/70 focus:outline-none focus:ring-2 focus:ring-[#315EF5]/35 focus:border-[#315EF5] transition",
        className
      )}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "w-full rounded-xl border border-[#C4C5D8] dark:border-[#3A4667] bg-surface p-3.5 text-sm text-ink placeholder:text-ink-secondary/70 focus:outline-none focus:ring-2 focus:ring-[#315EF5]/35 focus:border-[#315EF5] transition",
        className
      )}
      {...props}
    />
  );
}
