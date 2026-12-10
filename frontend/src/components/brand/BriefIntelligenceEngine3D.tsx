"use client";

import React from "react";
import { motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, FileText, HelpCircle, ShieldCheck } from "lucide-react";

/**
 * Signature 3D visual: The Brief Intelligence Engine.
 * Uses CSS 3D perspective, layered translucent requirement cards, dimensional analytical rings,
 * connected SVG intelligence nodes, and subtle ambient lighting.
 */
export function BriefIntelligenceEngine3D() {
  return (
    <div
      className="relative w-full h-[430px] sm:h-[470px] flex items-center justify-center select-none overflow-visible"
      style={{ perspective: "1200px" }}
      aria-label="Brief Intelligence Engine 3D Visualization"
    >
      {/* Ambient Radial Lighting */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="w-72 h-72 rounded-full bg-[#4169E1]/15 blur-3xl animate-pulse" />
        <div className="w-56 h-56 rounded-full bg-[#8768E8]/15 blur-3xl -ml-20 mt-16" />
      </div>

      {/* Dimensional Analytical Rings */}
      <motion.div
        animate={{ rotateZ: 360 }}
        transition={{ duration: 48, repeat: Infinity, ease: "linear" }}
        className="absolute w-[340px] h-[340px] sm:w-[390px] sm:h-[390px] rounded-full border border-dashed border-[#4169E1]/25 pointer-events-none"
        style={{ transform: "rotateX(64deg) rotateY(-12deg)" }}
      />
      <motion.div
        animate={{ rotateZ: -360 }}
        transition={{ duration: 36, repeat: Infinity, ease: "linear" }}
        className="absolute w-[260px] h-[260px] sm:w-[300px] sm:h-[300px] rounded-full border border-[#8768E8]/25 pointer-events-none"
        style={{ transform: "rotateX(68deg) rotateY(10deg)" }}
      />

      {/* Connected Node Mesh SVG */}
      <svg
        viewBox="0 0 420 380"
        className="absolute inset-0 w-full h-full pointer-events-none opacity-75"
      >
        <defs>
          <linearGradient id="brx-line" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#4169E1" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#27B889" stopOpacity="0.65" />
          </linearGradient>
        </defs>
        <path
          d="M 85 110 C 150 110, 165 180, 210 185"
          stroke="url(#brx-line)"
          strokeWidth="1.75"
          strokeDasharray="5 5"
          fill="none"
        />
        <path
          d="M 335 100 C 275 110, 260 175, 210 185"
          stroke="url(#brx-line)"
          strokeWidth="1.75"
          strokeDasharray="5 5"
          fill="none"
        />
        <path
          d="M 95 275 C 155 265, 175 215, 210 185"
          stroke="url(#brx-line)"
          strokeWidth="1.75"
          strokeDasharray="5 5"
          fill="none"
        />
        <path
          d="M 330 280 C 270 265, 250 215, 210 185"
          stroke="url(#brx-line)"
          strokeWidth="1.75"
          strokeDasharray="5 5"
          fill="none"
        />
        <circle cx="210" cy="185" r="6" fill="#4169E1" />
        <circle cx="85" cy="110" r="4" fill="#27B889" />
        <circle cx="335" cy="100" r="4" fill="#E9AA45" />
        <circle cx="95" cy="275" r="4" fill="#8768E8" />
        <circle cx="330" cy="280" r="4" fill="#E87979" />
      </svg>

      {/* Center Layered Brief Document Card */}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: [0, -6, 0] }}
        transition={{
          opacity: { duration: 0.5 },
          y: { duration: 5, repeat: Infinity, ease: "easeInOut" },
        }}
        className="relative z-20 w-[250px] sm:w-[280px] rounded-2xl border border-white/60 dark:border-[#2E3F6D] bg-white/90 dark:bg-[#111B35]/90 backdrop-blur-xl p-4 shadow-glow"
        style={{ transform: "rotateY(-6deg) rotateX(4deg)" }}
      >
        <div className="flex items-center justify-between border-b border-border pb-2.5 mb-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[#111B35] text-white flex items-center justify-center">
              <FileText className="w-3.5 h-3.5" />
            </div>
            <div>
              <p className="text-xs font-bold text-ink">BriefReady Engine</p>
              <p className="text-[10px] font-mono text-ink-secondary">9-STAGE VALIDATED</p>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[#27B889]/15 text-[#1A8A65]">
            82/100
          </span>
        </div>

        <div className="space-y-2">
          <div className="rounded-lg bg-[#F6F8FC] dark:bg-[#1D2B4A] p-2 border border-border">
            <div className="flex items-center justify-between text-[10px] font-mono text-[#1A8A65] mb-0.5">
              <span>REQ-001 • CONFIRMED</span>
              <span>96%</span>
            </div>
            <p className="text-[11px] text-ink font-medium leading-snug">
              Mobile-first catalog & cart verified against quote
            </p>
          </div>
          <div className="rounded-lg bg-[#E87979]/10 p-2 border border-[#E87979]/30">
            <div className="flex items-center justify-between text-[10px] font-mono text-[#C94848] mb-0.5">
              <span>REQ-201 • CONFLICT</span>
              <span>ACTION</span>
            </div>
            <p className="text-[11px] text-ink font-medium leading-snug">
              Mandatory login vs. guest checkout detected
            </p>
          </div>
          <div className="flex items-center justify-between pt-1 text-[10px] font-mono text-ink-secondary">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-[#4169E1]" /> Evidence Grounded
            </span>
            <span>v1.0</span>
          </div>
        </div>
      </motion.div>

      {/* Floating Satellite Cards */}
      <motion.div
        animate={{ y: [0, -8, 0] }}
        transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut", delay: 0.3 }}
        className="absolute top-6 left-2 sm:left-6 z-30 w-44 rounded-xl bg-white/85 dark:bg-[#111B35]/85 backdrop-blur-md border border-border p-2.5 shadow-soft"
      >
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#27B889] shrink-0" />
          <div>
            <p className="text-[11px] font-semibold text-ink">Confirmed</p>
            <p className="text-[10px] text-ink-secondary font-mono">Quote offsets linked</p>
          </div>
        </div>
      </motion.div>

      <motion.div
        animate={{ y: [0, 7, 0] }}
        transition={{ duration: 4.8, repeat: Infinity, ease: "easeInOut", delay: 0.8 }}
        className="absolute top-10 right-2 sm:right-5 z-30 w-44 rounded-xl bg-white/85 dark:bg-[#111B35]/85 backdrop-blur-md border border-border p-2.5 shadow-soft"
      >
        <div className="flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-[#E9AA45] shrink-0" />
          <div>
            <p className="text-[11px] font-semibold text-ink">Unclear Scope</p>
            <p className="text-[10px] text-ink-secondary font-mono">5 client questions</p>
          </div>
        </div>
      </motion.div>

      <motion.div
        animate={{ y: [0, 6, 0] }}
        transition={{ duration: 5.4, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
        className="absolute bottom-8 left-3 sm:left-8 z-30 w-44 rounded-xl bg-white/85 dark:bg-[#111B35]/85 backdrop-blur-md border border-border p-2.5 shadow-soft"
      >
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#8768E8] shrink-0" />
          <div>
            <p className="text-[11px] font-semibold text-ink">Missing Decisions</p>
            <p className="text-[10px] text-ink-secondary font-mono">Payment &amp; refunds</p>
          </div>
        </div>
      </motion.div>

      <motion.div
        animate={{ y: [0, -7, 0] }}
        transition={{ duration: 4.6, repeat: Infinity, ease: "easeInOut", delay: 1.1 }}
        className="absolute bottom-6 right-2 sm:right-6 z-30 w-44 rounded-xl bg-white/85 dark:bg-[#111B35]/85 backdrop-blur-md border border-border p-2.5 shadow-soft"
      >
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-[#E87979] shrink-0" />
          <div>
            <p className="text-[11px] font-semibold text-ink">Contradictions</p>
            <p className="text-[10px] text-ink-secondary font-mono">Zero silent guesses</p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
