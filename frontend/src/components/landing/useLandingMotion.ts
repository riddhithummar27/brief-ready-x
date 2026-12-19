"use client";

import { useEffect, useRef } from "react";

export function useLandingMotion() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root || !window.matchMedia) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sections = Array.from(root.querySelectorAll<HTMLElement>(".br-story-section, .br-final-cta"));
    let frame = 0;

    const update = () => {
      frame = 0;
      const height = window.innerHeight;
      const range = document.documentElement.scrollHeight - height;
      root.style.setProperty("--br-page-progress", String(range > 0 ? window.scrollY / range : 0));
      if (reduced.matches) return;
      root.style.setProperty("--br-hero-drift", `${Math.min(window.scrollY, height) * 0.18}px`);
      sections.forEach((section) => {
        const rect = section.getBoundingClientRect();
        const progress = Math.max(0, Math.min(1, (height - rect.top) / (height + rect.height)));
        section.style.setProperty("--br-section-progress", String(progress));
        section.style.setProperty("--br-section-drift", `${(0.5 - progress) * 38}px`);
      });
    };
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    reduced.addEventListener("change", schedule);
    schedule();
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      reduced.removeEventListener("change", schedule);
    };
  }, []);
  return ref;
}
