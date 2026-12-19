import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// Mock next/navigation
const pushMock = vi.fn();
const replaceMock = vi.fn();
const routerMock = { push: pushMock, replace: replaceMock };
vi.mock("next/navigation", () => ({
  useRouter: () => routerMock,
  usePathname: () => "/projects/demo-123",
}));

// Mock API module
vi.mock("@/lib/api", () => ({
  api: {
    analyzeProject: vi.fn().mockResolvedValue({
      project: { id: "proj-456", name: "Custom App" },
    }),
    getProject: vi.fn().mockResolvedValue({
      project: {
        id: "demo-123",
        name: "Custom E-Commerce Store",
        category: "E-Commerce & SaaS",
        summary: "Mobile-friendly storefront",
        status: "analyzed",
        is_demo: false,
        completeness_score: 68,
        completeness_explanation: "Rule-based readiness score",
        completeness_breakdown: {
          score: 68,
          explanation: "Rule-based",
          categories: [],
          recommended_next_actions: ["Resolve REQ-201"],
        },
        brief_sections: [{ id: "sec-1", title: "1. Project Overview", content: "<p>Overview</p>", order: 1 }],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      original_request: {
        id: "req-1",
        raw_text: "Users must create an account before purchasing. Also customers can buy without registering.",
        additional_context: "",
        analysis_depth: "standard",
        source_type: "demo",
        created_at: new Date().toISOString(),
      },
      latest_analysis: null,
      requirements: [
        {
          id: "r1",
          project_id: "demo-123",
          code: "REQ-001",
          title: "Account Creation",
          description: "Users register before purchase",
          requirement_type: "functional",
          classification: "confirmed",
          priority: "high",
          confidence: 0.95,
          reasoning: "Explicitly stated",
          clarification: "",
          status: "open",
          related_requirement_codes: [],
          evidence_verified: true,
          evidence: [
            {
              quote: "Users must create an account before purchasing.",
              start_offset: 0,
              end_offset: 45,
              verified_in_source: true,
              verification_note: "Verified",
            },
          ],
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ],
      deliverables: [
        {
          id: "d1",
          project_id: "demo-123",
          title: "Responsive Storefront",
          description: "Storefront UI",
          category: "Frontend",
          source_origin: "explicitly_requested",
          priority: "high",
          completed: false,
        },
      ],
      client_questions: [],
      risks: [],
      dependencies: [],
      versions: [],
    }),
    updateRequirement: vi.fn().mockResolvedValue({ requirement: {} }),
    updateDeliverable: vi.fn().mockResolvedValue({ deliverable: { completed: true } }),
    getChatHistory: vi.fn().mockResolvedValue({
      conversation: { id: "conv-1" },
      messages: [],
    }),
    sendChatMessage: vi.fn().mockResolvedValue({
      conversation: { id: "conv-1" },
      message: {
        id: "m-2",
        conversation_id: "conv-1",
        project_id: "demo-123",
        role: "assistant",
        content: "Payment gateway is missing because no processor was named.",
        proposed_action: null,
        action_applied: false,
        created_at: new Date().toISOString(),
      },
    }),
    exportBrief: vi.fn().mockResolvedValue({
      blob: new Blob(["%PDF-1.4"], { type: "application/pdf" }),
      filename: "novacart.pdf",
      textPreview: "# NovaCart",
    }),
    getPublicClarification: vi.fn().mockResolvedValue({
      project_id: "proj-456",
      project_name: "Client Portal Build",
      category: "SaaS Web App",
      questions: [
        {
          id: "q-1",
          project_id: "proj-456",
          question_text: "Which payment gateway should be integrated?",
          reason: "Affects API architecture and fees.",
          priority: "critical",
          related_requirement_code: "REQ-002",
          status: "unanswered",
          client_answer: "",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ],
    }),
    submitPublicClarification: vi.fn().mockResolvedValue({
      updated_count: 1,
      updated_requirements_count: 1,
      brief_regenerated: true,
      completeness_score: 84,
      project_id: "proj-456",
      project_name: "Client Portal Build",
      category: "SaaS Web App",
      questions: [
        {
          id: "q-1",
          project_id: "proj-456",
          question_text: "Which payment gateway should be integrated?",
          reason: "Affects API architecture and fees.",
          priority: "critical",
          related_requirement_code: "REQ-002",
          status: "answered",
          client_answer: "Use Stripe Checkout.",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ],
    }),
    previewImpact: vi.fn().mockResolvedValue({
      proposed_change: "Add OAuth2 SSO to Account Creation",
      target_requirement_code: "REQ-001",
      change_type: "requirement_modification",
      scope_delta: "Extends REQ-001 with OAuth2/OIDC SSO login.",
      affected_requirements: [
        {
          code: "REQ-001",
          title: "Account Creation",
          classification: "confirmed",
          impact_type: "modified",
          current_state: "Users register before purchase",
          proposed_state: "Supports email/password and OAuth2 SSO.",
          evidence_quote: "Users must create an account before purchasing.",
        },
      ],
      contradictions_or_conflicts: [],
      effort_breakdown: [
        {
          area: "Auth/Security",
          task: "OIDC SSO callback and account linking",
          min_days: 1.5,
          max_days: 2.5,
          story_points: 3,
          rationale: "Integrate identity provider flow.",
        },
      ],
      effort_estimate: {
        delta_story_points: "+3 story points (verified task sum)",
        engineering_days_range: "+1.5 to 2.5 engineering days",
        confidence_level: "High",
        confidence_note: "Grounded in existing REQ-001 auth flow.",
      },
      complexity_shift: "Medium -> High",
      completeness_impact: {
        current_score: 68,
        estimated_delta: "-4%",
        projected_score: 64,
        explanation: "Needs IdP provider selection.",
      },
      risk_and_cost_impact: {
        baseline_risk_level: "Medium",
        projected_risk_level: "High",
        new_or_amplified_risks: ["Session linking edge cases"],
        cost_drivers: ["Enterprise SSO plan"],
      },
      testing_impact: ["OIDC callback and CSRF state tests"],
      new_or_affected_dependencies: ["Auth Service -> OIDC Provider"],
      timeline_impact: "Adds 1.5 to 2.5 engineering days.",
      side_by_side_comparison: [
        { dimension: "Scope", original: "Email registration", proposed: "Email + SSO" },
      ],
      transparent_assumptions: ["IdP supports standard OIDC."],
      recommended_client_questions: ["Which SSO providers should be supported?"],
      grounding_verification: {
        analyzed_requirements_count: 1,
        verified_requirement_refs: ["REQ-001"],
        dropped_unverified_refs: 0,
        math_verified: true,
        breakdown_sum_days: "1.5-2.5",
        breakdown_sum_points: 3,
        answered_questions_checked: 0,
      },
    }),
    createQuestion: vi.fn().mockResolvedValue({ question: { id: "q-new" } }),
    listDemoScenarios: vi.fn().mockResolvedValue({ scenarios: [] }),
    demoLogin: vi.fn().mockResolvedValue({
      user: { id: "u-demo", full_name: "Hackathon Judge (Demo)", email: "judge-demo@briefreadyx.app", email_verified: true },
      access_token: "brx_tok.demo.sig",
      is_demo_account: true,
      message: "Signed in to the Hackathon Judge Demo Account.",
    }),
    resetDemoData: vi.fn().mockResolvedValue({ reset: true, projects_count: 2, message: "Demo workspace reset." }),
    signup: vi.fn().mockResolvedValue({
      user: { id: "u-1", full_name: "Alex Rivera", email: "alex@example.com", email_verified: true },
      access_token: "brx_tok.mock.sig",
      requires_verification: false,
      message: "Account created! Welcome to BriefReady X, Alex Rivera.",
    }),
    verifyEmail: vi.fn().mockResolvedValue({
      verified: true,
      user: { id: "u-1", full_name: "Alex Rivera", email: "alex@example.com", email_verified: true },
      access_token: "brx_tok.mock.sig",
      message: "Email verified successfully.",
    }),
    login: vi.fn().mockResolvedValue({
      user: { id: "u-1", full_name: "Alex Rivera", email: "alex@example.com", email_verified: true },
      access_token: "brx_tok.mock.sig",
      message: "Welcome back!",
    }),
    getCurrentUser: vi.fn().mockResolvedValue({
      user: { id: "u-1", full_name: "Alex Rivera", email: "alex@example.com", email_verified: true },
    }),
    updateAccountProfile: vi.fn().mockResolvedValue({
      access_token: "brx_tok.mock.sig",
      user: { id: "u-1", full_name: "Alex Rivera Updated", username: "alex_rivera", email: "alex@example.com", email_verified: true },
      message: "Profile updated.",
    }),
    listProjectTemplates: vi.fn().mockResolvedValue({ templates: [] }),
  },
}));

import LandingPage from "@/app/page";
import NewAnalysisPage from "@/app/analyze/page";
import { AnalysisWorkspace } from "@/components/workspace/AnalysisWorkspace";
import DeliverablesPage from "@/app/projects/[id]/deliverables/page";
import ExportCenterPage from "@/app/projects/[id]/export/page";
import ImpactPreviewPage from "@/app/projects/[id]/impact/page";
import PublicClarificationPage from "@/app/clarify/[token]/page";
import SignUpPage from "@/app/signup/page";
import LoginPage from "@/app/login/page";
import SettingsPage from "@/app/settings/page";
import { FloatingAssistant } from "@/components/chat/FloatingAssistant";
import { api } from "@/lib/api";
import { clearAuthSession, setAuthSession } from "@/lib/session";

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe("BriefReady X Frontend Flows", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setAuthSession("tok-test", {
      id: "u-1",
      full_name: "Alex Rivera",
      email: "alex@example.com",
      email_verified: true,
    });
  });

  it("renders landing page with Sign in, Log in, and Analyze links", async () => {
    renderWithQuery(<LandingPage />);
    expect(screen.getByText(/From client request to project brief/i)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /^Sign up$/i })[0]).toHaveAttribute("href", "/signup");
    expect(screen.getAllByRole("link", { name: /^Log in$/i })[0]).toHaveAttribute("href", "/login");
    expect(screen.getAllByRole("link", { name: /Analyze a Requirement/i })[0]).toHaveAttribute(
      "href",
      "/analyze"
    );
  });

  it("submits New Analysis form with user-entered client request", async () => {
    renderWithQuery(<NewAnalysisPage />);
    fireEvent.change(screen.getByPlaceholderText(/Enter your project name/i), {
      target: { value: "Client Portal Build" },
    });
    fireEvent.change(screen.getByPlaceholderText(/Paste your client's actual message/i), {
      target: { value: "Need a customer portal with SSO login, Stripe billing, and dashboard." },
    });
    fireEvent.click(screen.getByRole("button", { name: /Analyze Requirements/i }));
    await waitFor(() => {
      expect(api.analyzeProject).toHaveBeenCalled();
      expect(pushMock).toHaveBeenCalledWith("/projects/proj-456");
    });
  });

  it("shows Done (green), Running, and Queued sequentially across the 6 Multi-Agent Council steps", async () => {
    vi.useFakeTimers();
    let resolveAnalysis: (val: Awaited<ReturnType<typeof api.analyzeProject>>) => void = () => {};
    vi.mocked(api.analyzeProject).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveAnalysis = resolve;
        }) as ReturnType<typeof api.analyzeProject>
    );

    try {
      renderWithQuery(<NewAnalysisPage />);
      fireEvent.change(screen.getByPlaceholderText(/Enter your project name/i), {
        target: { value: "Council Progress App" },
      });
      fireEvent.change(screen.getByPlaceholderText(/Paste your client's actual message/i), {
        target: { value: "Need login, Stripe checkout, and role permissions." },
      });

      fireEvent.click(screen.getByRole("button", { name: /Analyze Requirements/i }));

      const getStatuses = () =>
        Array.from(document.querySelectorAll("#agent-council-list > li")).map((li) => ({
          status: li.getAttribute("data-agent-status"),
          badgeText: li.querySelector("span")?.textContent,
          badgeClass: li.querySelector("span")?.className || "",
        }));

      // Initially Agent 1 is Running, Agents 2-6 are Queued
      expect(getStatuses().map((s) => s.badgeText)).toEqual([
        "Running",
        "Queued",
        "Queued",
        "Queued",
        "Queued",
        "Queued",
      ]);

      // Advance 1500ms so Agent 2 is Running -> Agent 1 is Done (green), 3-6 are Queued
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1500);
      });

      const afterFirstTick = getStatuses();
      expect(afterFirstTick.map((s) => s.badgeText)).toEqual([
        "Done",
        "Running",
        "Queued",
        "Queued",
        "Queued",
        "Queued",
      ]);
      expect(afterFirstTick[0].badgeClass).toContain("text-[#006C4C]");
      expect(afterFirstTick[0].badgeClass).toContain("bg-[#E6F7F1]");

      await act(async () => {
        resolveAnalysis({ project: { id: "proj-council", name: "Council Progress App" } } as Awaited<ReturnType<typeof api.analyzeProject>>);
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("renders AnalysisWorkspace, allows requirement resolution & copy", async () => {
    renderWithQuery(<AnalysisWorkspace projectId="demo-123" />);
    await waitFor(() => {
      expect(screen.getByText(/Account Creation/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Verified in source/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Resolve/i }));
    await waitFor(() => {
      expect(api.updateRequirement).toHaveBeenCalledWith("r1", { status: "resolved" });
    });

    fireEvent.click(screen.getByRole("button", { name: /Client Update/i }));
    expect(navigator.clipboard.writeText).toHaveBeenCalled();
  });

  it("toggles deliverable checklist completion", async () => {
    renderWithQuery(<DeliverablesPage params={{ id: "demo-123" }} />);
    await waitFor(() => {
      expect(screen.getByText(/Responsive Storefront/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText(/Responsive Storefront/i));
    await waitFor(() => {
      expect(api.updateDeliverable).toHaveBeenCalledWith("d1", { completed: true });
    });
  });

  it("sends message in BriefReady Assistant", async () => {
    renderWithQuery(<FloatingAssistant embedded />);
    await waitFor(() => {
      expect(screen.getByLabelText(/Ask BriefReady Assistant/i)).toBeInTheDocument();
    });
    const input = screen.getByLabelText(/Ask BriefReady Assistant/i);
    fireEvent.change(input, { target: { value: "Why is payment missing?" } });
    fireEvent.click(screen.getByRole("button", { name: /Send message/i }));
    await waitFor(() => {
      expect(api.sendChatMessage).toHaveBeenCalled();
      expect(screen.getByText(/no processor was named/i)).toBeInTheDocument();
    });
  });

  it("triggers PDF export from Export Center", async () => {
    URL.createObjectURL = vi.fn(() => "blob:mock");
    URL.revokeObjectURL = vi.fn();
    renderWithQuery(<ExportCenterPage params={{ id: "demo-123" }} />);
    const btn = await screen.findByRole("button", { name: /Export PDF/i });
    fireEvent.click(btn);
    await waitFor(() => {
      expect(api.exportBrief).toHaveBeenCalledWith("demo-123", "pdf", true);
    });
  });

  it("shows Edit Response and Thank You options after submitting client clarification form", async () => {
    renderWithQuery(<PublicClarificationPage params={{ token: "tok-123" }} />);
    const textarea = await screen.findByPlaceholderText(/Enter your decision or clarification here/i);
    fireEvent.change(textarea, { target: { value: "Use Stripe Checkout." } });
    fireEvent.click(screen.getByRole("button", { name: /Submit Clarifications/i }));

    await waitFor(() => {
      expect(api.submitPublicClarification).toHaveBeenCalledWith("tok-123", [
        { question_id: "q-1", client_answer: "Use Stripe Checkout." },
      ], { client_name: "", client_email: "" });
      expect(screen.getByRole("button", { name: /Edit Response/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Thank You/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Edit Response/i }));
    expect(await screen.findByDisplayValue("Use Stripe Checkout.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Save Updated Clarifications/i }));
    const thankYouBtn = await screen.findByRole("button", { name: /Thank You/i });
    fireEvent.click(thankYouBtn);
    expect(await screen.findByRole("heading", { name: /Thank You!/i })).toBeInTheDocument();
  });

  it("runs grounded What-If impact simulation with baseline selector and adds question", async () => {
    renderWithQuery(<ImpactPreviewPage params={{ id: "demo-123" }} />);
    const select = await screen.findByLabelText(/Target Baseline Requirement/i);
    fireEvent.change(select, { target: { value: "REQ-001" } });

    const input = screen.getByPlaceholderText(/Describe a scope change, modification, or removal/i);
    fireEvent.change(input, { target: { value: "Add OAuth2 SSO to Account Creation" } });
    fireEvent.click(screen.getByRole("button", { name: /Run What-If Analysis/i }));

    await waitFor(() => {
      expect(api.previewImpact).toHaveBeenCalledWith(
        "demo-123",
        "Add OAuth2 SSO to Account Creation",
        "REQ-001"
      );
      expect(screen.getByText(/OIDC SSO callback and account linking/i)).toBeInTheDocument();
      expect(screen.getAllByText(/\+1\.5 to 2\.5 engineering days/i).length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole("button", { name: /Add Question/i }));
    await waitFor(() => {
      expect(api.createQuestion).toHaveBeenCalled();
    });
  });

  it("redirects unauthenticated users from workspace routes to /login", async () => {
    clearAuthSession();
    renderWithQuery(<NewAnalysisPage />);
    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith("/login?next=%2Fprojects%2Fdemo-123");
    });
    expect(screen.queryByRole("button", { name: /Analyze Requirements/i })).not.toBeInTheDocument();
  });

  it("handles direct signup and signs the user in without OTP verification", async () => {
    clearAuthSession();
    renderWithQuery(<SignUpPage />);
    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: "Alex Rivera" } });
    fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: "alex@example.com" } });
    fireEvent.change(screen.getByLabelText(/^Password$/i), { target: { value: "Password123" } });
    fireEvent.change(screen.getByLabelText(/Confirm Password/i), { target: { value: "Password123" } });
    fireEvent.click(screen.getByRole("button", { name: /Create Account/i }));

    await waitFor(() => {
      expect(api.signup).toHaveBeenCalledWith({
        full_name: "Alex Rivera",
        email: "alex@example.com",
        password: "Password123",
      });
      expect(pushMock).toHaveBeenCalledWith("/dashboard");
    });
  });

  it("updates the account display name and username from Settings", async () => {
    renderWithQuery(<SettingsPage />);
    const displayName = await screen.findByLabelText(/Display name/i);
    const username = screen.getByLabelText(/Username/i);
    fireEvent.change(displayName, { target: { value: "Alex Rivera Updated" } });
    fireEvent.change(username, { target: { value: "alex_rivera" } });
    fireEvent.change(screen.getByLabelText(/Current password to save profile changes/i), {
      target: { value: "Password123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Save profile/i }));

    await waitFor(() => {
      expect(api.updateAccountProfile).toHaveBeenCalledWith({
        full_name: "Alex Rivera Updated",
        username: "alex_rivera",
        current_password: "Password123",
      });
      expect(screen.getByText(/Your profile has been updated/i)).toBeInTheDocument();
    });
  });

  it("displays demo account credentials and authenticates with one click", async () => {
    clearAuthSession();
    renderWithQuery(<LoginPage />);
    expect(screen.getByText(/judge-demo@briefreadyx.app/i)).toBeInTheDocument();
    expect(screen.getByText(/JudgeDemo2026!/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Try Demo Account/i }));

    await waitFor(() => {
      expect(api.demoLogin).toHaveBeenCalled();
      expect(pushMock).toHaveBeenCalledWith("/scenarios");
    });
  });
});
