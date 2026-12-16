"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowRight, Menu, Play, ShieldCheck } from "lucide-react";
import { BriefReadyLogo } from "@/components/brand/BriefReadyLogo";
import { api } from "@/lib/api";
import { LandingStory } from "@/components/landing/LandingStory";
import { useLandingMotion } from "@/components/landing/useLandingMotion";

const HeroDocument3D = dynamic(
  () => import("@/components/three/HeroDocument3D").then((m) => m.HeroDocument3D),
  { ssr: false, loading: () => <div className="br-scene-loading" /> }
);

export default function LandingPage() {
  const landingRef = useLandingMotion();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  async function openDemo() {
    setLoading(true);
    setError("");
    try {
      const detail = await api.loadDemoProject();
      router.push("/projects/" + detail.project.id);
    } catch {
      setError("The demo could not be loaded. Please try again.");
      setLoading(false);
    }
  }
  return (
    <div className="br-landing" ref={landingRef}>
      <div className="br-scroll-progress" aria-hidden="true" />
      <header className="br-header">
        <div className="br-header-inner">
          <Link href="/" className="br-brand" aria-label="BriefReady X home">
            <span className="br-brand-icon"><BriefReadyLogo size={28} /></span>
            <span>BriefReady <b>X</b></span>
          </Link>
          <nav className="br-nav" aria-label="Primary">
            <a href="#intelligence">Intelligence</a>
            <a href="#workflow">Workflow</a>
            <a href="#preview">Live preview</a>
          </nav>
          <div className="br-header-actions">
            <Link href="/dashboard" className="br-nav-workspace">Open Workspace</Link>
            <Link href="/login" className="br-login">Log in</Link>
            <Link href="/analyze" className="br-nav-cta">Analyze a Requirement <ArrowRight size={15} /></Link>
            <details className="br-mobile-menu">
              <summary aria-label="Open navigation"><Menu size={20} /></summary>
              <nav aria-label="Mobile navigation">
                <a href="#intelligence">Intelligence</a><a href="#workflow">Workflow</a>
                <a href="#preview">Live preview</a><Link href="/dashboard">Open Workspace</Link>
                <Link href="/login">Log in</Link><Link href="/analyze">Analyze a Requirement</Link>
              </nav>
            </details>
          </div>
        </div>
      </header>
      <main>
        <section className="br-hero" id="hero">
          <div className="br-hero-inner">
            <div className="br-hero-copy">
              <div className="br-eyebrow"><span className="br-live-dot" /> Requirement analysis</div>
              <h1>Understand<br /><span>before you build.</span></h1>
              <p>Turn uncertain client conversations into clear, evidence-linked project briefs. Find the gaps, resolve conflicts and plan with confidence.</p>
              <div className="br-hero-actions">
                <Link href="/analyze" className="br-primary">Analyze a Requirement <ArrowRight size={18} /></Link>
                <button type="button" onClick={openDemo} disabled={loading} className="br-secondary"><Play size={16} /> {loading ? "Loading demo…" : "Try Live Demo"}</button>
              </div>
              {error && <p role="alert" className="br-error">{error}</p>}
              <div className="br-hero-caption"><ShieldCheck size={17} /> Source-linked findings <span /> Human-controlled decisions</div>
            </div>
            <div className="br-visual">
              <div className="br-visual-halo" />
              <div className="br-canvas"><HeroDocument3D /></div>
              <div className="br-visual-index">Example brief · Live scan</div>
            </div>
          </div>
          <div className="br-hero-footer">
            <span>From client request to project brief</span>
            <a href="#problem">Explore how it works <ArrowDown size={14} /></a>
          </div>
        </section>
        <LandingStory />
      </main>
      <footer className="br-footer"><span>BriefReady X · Understand Before You Build</span><Link href="/dashboard">Workspace <ArrowRight size={15} /></Link></footer>
    </div>
  );
}
