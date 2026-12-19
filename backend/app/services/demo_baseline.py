"""Realistic preloaded baseline projects for the isolated Hackathon Judge Demo account."""

from __future__ import annotations

from typing import List, Tuple

from app.schemas.analysis import (
    ClientQuestionItem,
    DeliverableCategory,
    DeliverableItem,
    DeliverableOrigin,
    DependencyItem,
    DependencyOrigin,
    DependencyType,
    PriorityLevel,
    RequirementClassification,
    RequirementsBucket,
    RiskItem,
    RiskSeverity,
    StructuredAnalysisOutput,
)
from app.services.analysis_pipeline import (
    _Stage2ClassifiedReq,
    augment_scopeshield_and_dependencies,
    build_agent_council_report,
    build_brief_sections,
    compute_completeness_report,
    ensure_missing_dimension_coverage,
    validate_evidence_stage3,
)
from app.services.project_templates import DEMO_SCENARIOS


def _build_urbanvibe_baseline() -> Tuple[str, str, StructuredAnalysisOutput]:
    s1 = DEMO_SCENARIOS[0]
    raw = s1["raw_request"]
    reqs = validate_evidence_stage3(
        [
            _Stage2ClassifiedReq(
                id="REQ-001",
                title="Browse Clothing Catalog & Search Products",
                description="Customers can browse UrbanVibe clothing items and search products.",
                requirement_type="functional",
                classification=RequirementClassification.CONFIRMED,
                exact_quotes=["browse clothes, search products"],
                reasoning="Explicitly requested core storefront discovery workflow.",
                priority=PriorityLevel.CRITICAL,
                confidence=0.96,
            ),
            _Stage2ClassifiedReq(
                id="REQ-002",
                title="Shopping Cart & Order Placement",
                description="Customers can add clothing items to a shopping cart and place orders.",
                requirement_type="functional",
                classification=RequirementClassification.CONFIRMED,
                exact_quotes=["add items to their cart and place orders"],
                reasoning="Explicitly specified checkout funnel actions.",
                priority=PriorityLevel.CRITICAL,
                confidence=0.96,
            ),
            _Stage2ClassifiedReq(
                id="REQ-003",
                title="Post-Purchase Order Confirmation",
                description="Customers receive order confirmation after completing a purchase.",
                requirement_type="functional",
                classification=RequirementClassification.CONFIRMED,
                exact_quotes=["receive order confirmation after purchasing"],
                reasoning="Explicitly requested post-order confirmation notification.",
                priority=PriorityLevel.HIGH,
                confidence=0.94,
            ),
            _Stage2ClassifiedReq(
                id="REQ-004",
                title="30-Day Launch Timeline & ₹80,000 Budget Constraint",
                description="Target launch within 30 days with an approximate budget of ₹80,000.",
                requirement_type="budget",
                classification=RequirementClassification.CONFIRMED,
                exact_quotes=["launch within 30 days. My budget is around ₹80,000."],
                reasoning="Explicit delivery deadline and target budget stated by client.",
                priority=PriorityLevel.HIGH,
                confidence=0.95,
            ),
            _Stage2ClassifiedReq(
                id="REQ-005",
                title="Modern, Clean & Mobile-Friendly Design",
                description="Qualitative UI expectations ('modern and clean design', 'works well on mobile phones') lack concrete design tokens, breakpoints, or visual references.",
                requirement_type="ux",
                classification=RequirementClassification.UNCLEAR,
                exact_quotes=["a modern and clean design that works well on mobile phones"],
                reasoning="'Modern', 'clean', and 'works well on mobile' are subjective without device matrix or Figma/theme specification.",
                priority=PriorityLevel.MEDIUM,
                confidence=0.86,
                clarification="Share 2–3 reference storefronts or confirm target mobile viewport breakpoints and whether a pre-built theme is acceptable.",
            ),
            _Stage2ClassifiedReq(
                id="REQ-101",
                title="Payment Gateway & Supported Payment Methods",
                description="No payment provider (Razorpay, Stripe, Cashfree) or payment modes (UPI, cards, COD) are specified despite online order placement.",
                requirement_type="integration",
                classification=RequirementClassification.MISSING,
                exact_quotes=[],
                reasoning="Order placement requires an agreed checkout payment provider, settlement flow, and refund handling.",
                priority=PriorityLevel.CRITICAL,
                confidence=0.94,
                clarification="Which payment gateway (e.g., Razorpay, Cashfree, Stripe) and methods (UPI, cards, COD) must be supported?",
            ),
            _Stage2ClassifiedReq(
                id="REQ-102",
                title="Shipping Carriers, Delivery Zones & Tracking",
                description="No shipping partner, serviceable regions, delivery SLA, or return/exchange policy is defined.",
                requirement_type="integration",
                classification=RequirementClassification.MISSING,
                exact_quotes=[],
                reasoning="Clothing e-commerce requires shipping calculation, order fulfillment handoff, and size return rules.",
                priority=PriorityLevel.HIGH,
                confidence=0.91,
                clarification="Which courier partners (e.g., Shiprocket, Delhivery, BlueDart), shipping regions, and return/size-exchange rules apply?",
            ),
        ],
        raw,
    )
    reqs = ensure_missing_dimension_coverage(reqs, raw, s1["additional_context"])
    bucket = RequirementsBucket(
        confirmed=[r for r in reqs if r.classification == RequirementClassification.CONFIRMED],
        unclear=[r for r in reqs if r.classification == RequirementClassification.UNCLEAR],
        missing=[r for r in reqs if r.classification == RequirementClassification.MISSING],
        assumption=[],
        contradictory=[],
    )

    deliverables = [
        DeliverableItem(
            title="UrbanVibe Product Catalog & Search UI",
            description="Filterable clothing catalog and search experience linked to product variants and sizes.",
            category=DeliverableCategory.FRONTEND,
            source_origin=DeliverableOrigin.EXPLICITLY_REQUESTED,
            priority=PriorityLevel.CRITICAL,
            related_requirement_code="REQ-001",
        ),
        DeliverableItem(
            title="Cart, Checkout & Order Confirmation Service",
            description="Shopping cart persistence, order placement workflow, and post-purchase confirmation dispatch.",
            category=DeliverableCategory.BACKEND,
            source_origin=DeliverableOrigin.EXPLICITLY_REQUESTED,
            priority=PriorityLevel.CRITICAL,
            related_requirement_code="REQ-002",
        ),
        DeliverableItem(
            title="Payment & Shipping Integration Layer",
            description="Configurable adapter awaiting client choice of payment provider and shipping carrier.",
            category=DeliverableCategory.INTEGRATIONS,
            source_origin=DeliverableOrigin.AI_SUGGESTED,
            priority=PriorityLevel.HIGH,
            related_requirement_code="REQ-101",
        ),
    ]
    questions = [
        ClientQuestionItem(
            question_text="Which payment gateway (e.g., Razorpay, Cashfree, Stripe) and payment methods (UPI, cards, Cash on Delivery) do you want at checkout?",
            reason="Checkout cannot go live without verified gateway credentials and webhook settlement.",
            related_requirement_code="REQ-101",
            priority=PriorityLevel.CRITICAL,
            expected_response_type="choice",
        ),
        ClientQuestionItem(
            question_text="Which courier partners (e.g., Shiprocket, Delhivery) and return/size-exchange rules should apply for UrbanVibe orders?",
            reason="Affects shipping fee calculation, order status emails, and return workflows.",
            related_requirement_code="REQ-102",
            priority=PriorityLevel.HIGH,
            expected_response_type="specification",
        ),
        ClientQuestionItem(
            question_text="Should order confirmation be sent via email, SMS, or WhatsApp, and is a store admin panel needed to manage clothing inventory?",
            reason="Clarifies notification provider costs and catalog update workflows within the 30-day timeline.",
            related_requirement_code="REQ-003",
            priority=PriorityLevel.HIGH,
            expected_response_type="decision",
        ),
    ]
    risks = [
        RiskItem(
            name="Undefined Payment & Fulfillment Providers in 30-Day Window",
            category="integration",
            severity=RiskSeverity.HIGH,
            reason="Client requested order placement within 30 days on ₹80,000 without naming payment gateway, shipping provider, or admin workflow.",
            potential_impact="Late gateway KYC or courier onboarding can slip the 30-day launch date.",
            recommended_action="Confirm payment provider and courier partner before Sprint 1 kickoff.",
            related_requirement_code="REQ-101",
            is_source_supported=True,
        )
    ]
    deps = [
        DependencyItem(
            source_node="Payment Gateway Selection (REQ-101)",
            target_node="Order Placement & Confirmation (REQ-002)",
            dependency_type=DependencyType.BLOCKER,
            origin=DependencyOrigin.AI_INFERRED,
            explanation="Checkout settlement and order confirmation require an agreed payment provider.",
            is_blocker=True,
        ),
        DependencyItem(
            source_node="Shipping Carrier & Return Policy (REQ-102)",
            target_node="Customer Order Fulfillment",
            dependency_type=DependencyType.INTEGRATION,
            origin=DependencyOrigin.AI_INFERRED,
            explanation="Shipping rates and tracking dispatch depend on carrier rules.",
            is_blocker=False,
        ),
    ]
    from app.services.analysis_pipeline import _Stage5to7Output

    stage5 = augment_scopeshield_and_dependencies(
        bucket,
        raw,
        s1["additional_context"],
        _Stage5to7Output(
            deliverables=deliverables,
            client_questions=questions,
            risks=risks,
            dependencies=deps,
            acceptance_criteria={
                "REQ-001": "Catalog browsing and keyword search return matching clothing items and preserve filters across reload.",
                "REQ-002": "Adding/updating cart quantities persists accurately and order placement creates an atomic order record.",
                "REQ-003": "Successful purchase triggers order confirmation containing order ID, items, total, and timestamp.",
            },
        ),
    )
    comp = compute_completeness_report(bucket, stage5.deliverables, stage5.client_questions, stage5.risks, stage5.dependencies)
    sections = build_brief_sections(
        project_name=s1["project_name"],
        project_summary=s1["summary"],
        original_request=raw,
        bucket=bucket,
        deliverables=stage5.deliverables,
        dependencies=stage5.dependencies,
        risks=stage5.risks,
        questions=stage5.client_questions,
        acceptance_criteria_map=stage5.acceptance_criteria,
    )
    council = build_agent_council_report(bucket, stage5.deliverables, stage5.dependencies, stage5.risks, stage5.client_questions, comp, {"baseline_seed": 0.01})
    return (
        s1["category"],
        s1["additional_context"],
        StructuredAnalysisOutput(
            project_name=s1["project_name"],
            project_summary=s1["summary"],
            original_request=raw,
            requirements=bucket,
            deliverables=stage5.deliverables,
            client_questions=stage5.client_questions,
            risks=stage5.risks,
            dependencies=stage5.dependencies,
            completeness=comp,
            brief_sections=sections,
            agent_council=council,
            stage_timings={"baseline_seed": 0.01},
        ),
    )


def _build_edupulse_baseline() -> Tuple[str, str, StructuredAnalysisOutput]:
    s3 = DEMO_SCENARIOS[2]
    raw = s3["raw_request"]
    reqs = validate_evidence_stage3(
        [
            _Stage2ClassifiedReq(
                id="REQ-001",
                title="Student Registration & Login",
                description="Students register and log in to access institute learning modules.",
                requirement_type="functional",
                classification=RequirementClassification.CONFIRMED,
                exact_quotes=["Students should register, log in"],
                reasoning="Explicitly stated authentication flow.",
                priority=PriorityLevel.CRITICAL,
                confidence=0.95,
            ),
            _Stage2ClassifiedReq(
                id="REQ-002",
                title="Recorded Lectures, Study Materials & Online Tests",
                description="Access recorded video lectures, downloadable materials, and online assessment tests.",
                requirement_type="functional",
                classification=RequirementClassification.CONFIRMED,
                exact_quotes=["access recorded lectures, download study materials and take online tests"],
                reasoning="Core LMS content delivery features requested explicitly.",
                priority=PriorityLevel.CRITICAL,
                confidence=0.95,
            ),
            _Stage2ClassifiedReq(
                id="REQ-003",
                title="Web + Android Multi-Platform Delivery",
                description="Client requires both an Android application and a website.",
                requirement_type="technical",
                classification=RequirementClassification.CONFIRMED,
                exact_quotes=["We need an Android application and a website."],
                reasoning="Two client platforms explicitly requested.",
                priority=PriorityLevel.CRITICAL,
                confidence=0.96,
            ),
            _Stage2ClassifiedReq(
                id="REQ-004",
                title="Live Video Classes & Student Progress Dashboard",
                description="Live interactive classes, student progress tracking, and an admin dashboard.",
                requirement_type="functional",
                classification=RequirementClassification.UNCLEAR,
                exact_quotes=["live video classes, payment integration, student progress tracking and an admin dashboard"],
                reasoning="Live streaming provider (Zoom/Agora/WebRTC), max live room capacity, and progress metrics are unspecified.",
                priority=PriorityLevel.HIGH,
                confidence=0.87,
                clarification="Clarify whether live classes embed a third-party SDK (Zoom/Mux/Agora) and specify peak concurrent live viewers.",
            ),
            _Stage2ClassifiedReq(
                id="REQ-201",
                title="Scope vs. 15-Day Timeline & ₹25,000 Budget Conflict",
                description="Full custom Web + Android LMS with live classes, payments, assessments, and 10,000-student scale conflicts sharply with a 15-day timeline and ₹25,000 budget.",
                requirement_type="business_rule",
                classification=RequirementClassification.CONTRADICTORY,
                exact_quotes=["The entire project should be completed within 15 days. Our budget is ₹25,000."],
                conflict_pair_quote="We need an Android application and a website.",
                reasoning="Multi-platform custom engineering + live video infrastructure cannot realistically ship within 15 days on ₹25,000 without phased scope or SaaS LMS tooling.",
                priority=PriorityLevel.CRITICAL,
                confidence=0.96,
                clarification="Confirm whether Phase 1 should focus on a web MVP with off-the-shelf video/payment integrations or adjust timeline and budget.",
            ),
        ],
        raw,
    )
    reqs = ensure_missing_dimension_coverage(reqs, raw, s3["additional_context"])
    bucket = RequirementsBucket(
        confirmed=[r for r in reqs if r.classification == RequirementClassification.CONFIRMED],
        unclear=[r for r in reqs if r.classification == RequirementClassification.UNCLEAR],
        missing=[r for r in reqs if r.classification == RequirementClassification.MISSING],
        assumption=[],
        contradictory=[r for r in reqs if r.classification == RequirementClassification.CONTRADICTORY],
    )
    questions = [
        ClientQuestionItem(
            question_text="Given the 15-day deadline and ₹25,000 budget, can Phase 1 launch as a web MVP first (recorded content + tests) before adding native Android and live video classes?",
            reason="Full multi-platform custom LMS + live streaming exceeds 15 days and ₹25,000 engineering capacity.",
            related_requirement_code="REQ-201",
            priority=PriorityLevel.CRITICAL,
            expected_response_type="decision",
        ),
        ClientQuestionItem(
            question_text="Out of 10,000 registered students, how many concurrent users will join live classes or submit online tests simultaneously?",
            reason="Live video bandwidth and concurrent exam load drive server and streaming provider costs.",
            related_requirement_code="REQ-004",
            priority=PriorityLevel.CRITICAL,
            expected_response_type="specification",
        ),
    ]
    from app.services.analysis_pipeline import _Stage5to7Output

    stage5 = augment_scopeshield_and_dependencies(
        bucket,
        raw,
        s3["additional_context"],
        _Stage5to7Output(
            deliverables=[
                DeliverableItem(
                    title="Student Auth, Recorded Content & Assessment Portal",
                    description="Web portal for student login, lecture playback, material downloads, and tests.",
                    category=DeliverableCategory.FRONTEND,
                    source_origin=DeliverableOrigin.EXPLICITLY_REQUESTED,
                    priority=PriorityLevel.CRITICAL,
                    related_requirement_code="REQ-002",
                )
            ],
            client_questions=questions,
            risks=[],
            dependencies=[
                DependencyItem(
                    source_node="Scope/Budget Phasing Decision (REQ-201)",
                    target_node="Android App & Live Video Delivery (REQ-003)",
                    dependency_type=DependencyType.BLOCKER,
                    origin=DependencyOrigin.AI_INFERRED,
                    explanation="Multi-platform and live video modules cannot start until MVP scope, budget, and timeline are reconciled.",
                    is_blocker=True,
                )
            ],
            acceptance_criteria={},
        ),
    )
    comp = compute_completeness_report(bucket, stage5.deliverables, stage5.client_questions, stage5.risks, stage5.dependencies)
    sections = build_brief_sections(
        project_name=s3["project_name"],
        project_summary=s3["summary"],
        original_request=raw,
        bucket=bucket,
        deliverables=stage5.deliverables,
        dependencies=stage5.dependencies,
        risks=stage5.risks,
        questions=stage5.client_questions,
        acceptance_criteria_map=stage5.acceptance_criteria,
    )
    council = build_agent_council_report(bucket, stage5.deliverables, stage5.dependencies, stage5.risks, stage5.client_questions, comp, {"baseline_seed": 0.01})
    return (
        s3["category"],
        s3["additional_context"],
        StructuredAnalysisOutput(
            project_name=s3["project_name"],
            project_summary=s3["summary"],
            original_request=raw,
            requirements=bucket,
            deliverables=stage5.deliverables,
            client_questions=stage5.client_questions,
            risks=stage5.risks,
            dependencies=stage5.dependencies,
            completeness=comp,
            brief_sections=sections,
            agent_council=council,
            stage_timings={"baseline_seed": 0.01},
        ),
    )


def build_demo_account_baselines() -> List[Tuple[str, str, StructuredAnalysisOutput]]:
    """Return baseline preloaded projects strictly for the Hackathon Judge Demo Account."""
    return [_build_urbanvibe_baseline(), _build_edupulse_baseline()]
