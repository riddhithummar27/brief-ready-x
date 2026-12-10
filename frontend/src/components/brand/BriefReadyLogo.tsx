"use client";

import React from "react";

export function BriefReadyLogo({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="4" y="3" width="18" height="24" rx="3" stroke="#172443" strokeWidth="2" fill="#FFFFFF" />
      <path d="M9 10H17M9 15H15M9 20H13" stroke="#798398" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M2 15.5H28" stroke="#58C8E8" strokeWidth="2" strokeLinecap="round" />
      <path d="M21 19L27 25M27 19L21 25" stroke="#315EF5" strokeWidth="2.25" strokeLinecap="round" />
    </svg>
  );
}
