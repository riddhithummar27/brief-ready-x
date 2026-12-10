import React from "react";
import Link from "next/link";
import { BriefReadyLogo } from "@/components/brand/BriefReadyLogo";

export function PublicFooter() {
  return (
    <footer className="border-t border-[#E2E6F0] dark:border-[#232F4F] bg-white dark:bg-[#172443]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <BriefReadyLogo size={32} />
            <span className="font-heading font-bold text-base text-ink">BriefReady X</span>
          </div>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Understand Before You Build. Evidence-grounded project intelligence for software teams,
            agencies, and founders.
          </p>
        </div>

        <div>
          <h4 className="font-heading font-semibold text-sm text-ink mb-3">Platform</h4>
          <ul className="space-y-2 text-sm text-ink-secondary">
            <li><Link href="/features" className="hover:text-[#4169E1]">Features</Link></li>
            <li><Link href="/how-it-works" className="hover:text-[#4169E1]">How It Works</Link></li>
            <li><Link href="/analyze" className="hover:text-[#4169E1]">New Analysis</Link></li>
            <li><Link href="/dashboard" className="hover:text-[#4169E1]">Workspace Dashboard</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-heading font-semibold text-sm text-ink mb-3">Intelligence Modules</h4>
          <ul className="space-y-2 text-sm text-ink-secondary">
            <li><Link href="/projects" className="hover:text-[#4169E1]">All Projects</Link></li>
            <li><Link href="/assistant" className="hover:text-[#4169E1]">BriefReady Assistant</Link></li>
            <li><Link href="/help" className="hover:text-[#4169E1]">Help Center</Link></li>
            <li><Link href="/settings" className="hover:text-[#4169E1]">Settings</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-heading font-semibold text-sm text-ink mb-3">Company &amp; Support</h4>
          <ul className="space-y-2 text-sm text-ink-secondary">
            <li><Link href="/about" className="hover:text-[#4169E1]">About BriefReady X</Link></li>
            <li><Link href="/contact" className="hover:text-[#4169E1]">Contact</Link></li>
            <li><Link href="/auth" className="hover:text-[#4169E1]">Account &amp; Sign In</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-[#E2E6F0] dark:border-[#232F4F] py-5 px-4 text-center text-xs text-[#798398]">
        BriefReady X &mdash; Understand Before You Build. &bull; Evidence-Grounded Requirement Intelligence
      </div>
    </footer>
  );
}
