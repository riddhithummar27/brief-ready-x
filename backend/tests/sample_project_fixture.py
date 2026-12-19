"""Curated realistic Live Demo dataset (E-commerce Website) clearly labeled as Demo Data."""

from __future__ import annotations

from app.schemas.analysis import (
    DeliverableCategory,
    DeliverableItem,
    DeliverableOrigin,
    DependencyItem,
    DependencyOrigin,
    DependencyType,
    ClientQuestionItem,
    PriorityLevel,
    RequirementClassification,
    RequirementsBucket,
    RiskItem,
    RiskSeverity,
    StructuredAnalysisOutput,
)
from app.services.analysis_pipeline import (
    _Stage2ClassifiedReq,
    build_brief_sections,
    compute_completeness_report,
    validate_evidence_stage3,
)

DEMO_PROJECT_NAME = "NovaCart E-Commerce Platform (Live Demo)"
DEMO_PROJECT_CATEGORY = "E-Commerce & SaaS"
DEMO_PROJECT_SUMMARY = (
    "A mobile-friendly online shopping platform featuring product browsing, shopping cart, "
    "order tracking, and an admin management panel. Multiple critical business rules—including "
    "checkout authentication policy, payment gateways, and refund workflows—contain contradictions "
    "or remain unspecified."
)

DEMO_ORIGINAL_REQUEST = """Hi team, we want to build a modern, mobile-friendly e-commerce website called NovaCart for our retail catalog.
Customers should be able to browse products by category, search items, add products to a shopping cart, and check out online.
Users must create an account before purchasing so we can build customer profiles.
Also, customers should be able to purchase without registering so first-time buyers convert faster.
We need live order tracking after checkout and an admin dashboard where staff can add or update products and view orders.
Please make it fast, secure, and ready to scale for holiday traffic. Let us know what else you need!"""


def build_demo_analysis() -> StructuredAnalysisOutput:
    """Construct a fully evidence-verified demo analysis whose quotes match DEMO_ORIGINAL_REQUEST."""
    raw_reqs = [
        _Stage2ClassifiedReq(
            id="REQ-001",
            title="Mobile-Friendly E-Commerce Web Storefront",
            description="Responsive web application optimized for mobile and desktop browsers.",
            requirement_type="ux",
            classification=RequirementClassification.CONFIRMED,
            exact_quotes=["build a modern, mobile-friendly e-commerce website called NovaCart"],
            reasoning="Explicitly requested by the client in the opening statement.",
            priority=PriorityLevel.HIGH,
            confidence=0.96,
            clarification="",
        ),
        _Stage2ClassifiedReq(
            id="REQ-002",
            title="Product Catalog Browsing, Search & Cart",
            description="Category filtering, product search, and persistent shopping cart before checkout.",
            requirement_type="functional",
            classification=RequirementClassification.CONFIRMED,
            exact_quotes=["browse products by category, search items, add products to a shopping cart, and check out online"],
            reasoning="Core shopping funnel capabilities are explicitly enumerated.",
            priority=PriorityLevel.CRITICAL,
            confidence=0.95,
            clarification="",
        ),
        _Stage2ClassifiedReq(
            id="REQ-003",
            title="Admin Product & Order Management Dashboard",
            description="Staff portal to create/update catalog items and inspect customer orders.",
            requirement_type="functional",
            classification=RequirementClassification.CONFIRMED,
            exact_quotes=["an admin dashboard where staff can add or update products and view orders"],
            reasoning="Explicitly specifies both target user (staff) and core actions (add/update products, view orders).",
            priority=PriorityLevel.HIGH,
            confidence=0.94,
            clarification="",
        ),
        _Stage2ClassifiedReq(
            id="REQ-004",
            title="Live Order Tracking",
            description="Post-checkout order tracking requested without specifying carrier APIs, status stages, or real-time update cadence.",
            requirement_type="integration",
            classification=RequirementClassification.UNCLEAR,
            exact_quotes=["live order tracking after checkout"],
            reasoning="Mentioned explicitly, but 'live' could mean webhook-driven courier GPS tracking or simple fulfillment status milestones.",
            priority=PriorityLevel.HIGH,
            confidence=0.88,
            clarification="Confirm whether tracking uses shipping carrier APIs (e.g., Shippo/FedEx) or internal fulfillment status stages.",
        ),
        _Stage2ClassifiedReq(
            id="REQ-005",
            title="Performance, Security & Holiday Scaling Targets",
            description="Non-functional goals mentioned qualitatively without concrete SLA, concurrency, or compliance metrics.",
            requirement_type="non_functional",
            classification=RequirementClassification.UNCLEAR,
            exact_quotes=["make it fast, secure, and ready to scale for holiday traffic"],
            reasoning="Qualitative adjectives ('fast', 'secure', 'scale') cannot be tested without target response times, expected peak RPS, and security standards.",
            priority=PriorityLevel.HIGH,
            confidence=0.90,
            clarification="Define target concurrent users during peak holiday traffic and required compliance standards (e.g., PCI-DSS, GDPR).",
        ),
        _Stage2ClassifiedReq(
            id="REQ-101",
            title="Payment Gateway & Currency Selection",
            description="No payment processor (Stripe, PayPal, Razorpay), supported payment methods, or currencies are specified.",
            requirement_type="integration",
            classification=RequirementClassification.MISSING,
            exact_quotes=[],
            reasoning="Online checkout cannot be implemented without selecting a payment provider and supported currencies/taxes.",
            priority=PriorityLevel.CRITICAL,
            confidence=0.95,
            clarification="Which payment gateway(s), currencies, and tax calculation rules must be supported at launch?",
        ),
        _Stage2ClassifiedReq(
            id="REQ-102",
            title="Refunds, Cancellations & Return Policy",
            description="Post-purchase cancellation windows, partial/full refund rules, and inventory restocking logic are absent.",
            requirement_type="business_rule",
            classification=RequirementClassification.MISSING,
            exact_quotes=[],
            reasoning="E-commerce checkout requires defined refund/cancellation workflows and payment gateway refund integration.",
            priority=PriorityLevel.HIGH,
            confidence=0.91,
            clarification="Define order cancellation window, return eligibility rules, and automated vs manual refund approval.",
        ),
        _Stage2ClassifiedReq(
            id="REQ-103",
            title="Shipping Rules, Rates & Inventory Thresholds",
            description="Shipping zones, flat/real-time rates, and out-of-stock handling rules are omitted.",
            requirement_type="business_rule",
            classification=RequirementClassification.MISSING,
            exact_quotes=[],
            reasoning="Checkout totals and fulfillment depend on shipping logic and stock reservation behavior.",
            priority=PriorityLevel.HIGH,
            confidence=0.89,
            clarification="Specify domestic/international shipping zones, rate calculation method, and low-stock/backorder behavior.",
        ),
        _Stage2ClassifiedReq(
            id="REQ-201",
            title="Mandatory Registration vs Guest Checkout Conflict",
            description="Client simultaneously requires mandatory account creation before purchase AND purchasing without registration.",
            requirement_type="business_rule",
            classification=RequirementClassification.CONTRADICTORY,
            exact_quotes=["Users must create an account before purchasing so we can build customer profiles."],
            conflict_pair_quote="customers should be able to purchase without registering so first-time buyers convert faster.",
            reasoning="Both rules apply to the same checkout flow and directly contradict each other. A product decision is required before engineering.",
            priority=PriorityLevel.CRITICAL,
            confidence=0.98,
            clarification="Ask client: Should guest checkout be enabled with an optional post-purchase account creation prompt?",
        ),
    ]

    validated = validate_evidence_stage3(raw_reqs, DEMO_ORIGINAL_REQUEST)
    bucket = RequirementsBucket(
        confirmed=[r for r in validated if r.classification == RequirementClassification.CONFIRMED],
        unclear=[r for r in validated if r.classification == RequirementClassification.UNCLEAR],
        missing=[r for r in validated if r.classification == RequirementClassification.MISSING],
        contradictory=[r for r in validated if r.classification == RequirementClassification.CONTRADICTORY],
    )

    deliverables = [
        DeliverableItem(
            title="Responsive Storefront & Product Catalog UI",
            description="Mobile-first catalog browsing, category filters, search bar, and product detail views.",
            category=DeliverableCategory.FRONTEND,
            source_origin=DeliverableOrigin.EXPLICITLY_REQUESTED,
            priority=PriorityLevel.CRITICAL,
            related_requirement_code="REQ-001",
        ),
        DeliverableItem(
            title="Shopping Cart & Checkout Flow",
            description="Cart state persistence, quantity updates, and checkout summary screen.",
            category=DeliverableCategory.FRONTEND,
            source_origin=DeliverableOrigin.EXPLICITLY_REQUESTED,
            priority=PriorityLevel.CRITICAL,
            related_requirement_code="REQ-002",
        ),
        DeliverableItem(
            title="Admin Product & Order Portal",
            description="Role-protected staff interface to manage products and inspect orders.",
            category=DeliverableCategory.FRONTEND,
            source_origin=DeliverableOrigin.EXPLICITLY_REQUESTED,
            priority=PriorityLevel.HIGH,
            related_requirement_code="REQ-003",
        ),
        DeliverableItem(
            title="Catalog, Cart & Order REST APIs",
            description="Backend endpoints for inventory, orders, and authenticated staff mutations.",
            category=DeliverableCategory.BACKEND,
            source_origin=DeliverableOrigin.EXPLICITLY_REQUESTED,
            priority=PriorityLevel.CRITICAL,
            related_requirement_code="REQ-002",
        ),
        DeliverableItem(
            title="Relational Product, Order & User Schema",
            description="PostgreSQL schema with inventory locking, order line items, and audit timestamps.",
            category=DeliverableCategory.DATABASE,
            source_origin=DeliverableOrigin.AI_SUGGESTED,
            priority=PriorityLevel.HIGH,
            related_requirement_code="REQ-003",
        ),
        DeliverableItem(
            title="Payment Gateway & Webhook Integration",
            description="PCI-compliant tokenized checkout session and idempotent webhook processing.",
            category=DeliverableCategory.INTEGRATIONS,
            source_origin=DeliverableOrigin.AI_SUGGESTED,
            priority=PriorityLevel.CRITICAL,
            related_requirement_code="REQ-101",
        ),
        DeliverableItem(
            title="RBAC Authentication & Rate Limiting",
            description="Secure session handling separating customer and admin staff privileges.",
            category=DeliverableCategory.SECURITY,
            source_origin=DeliverableOrigin.AI_SUGGESTED,
            priority=PriorityLevel.CRITICAL,
            related_requirement_code="REQ-005",
        ),
        DeliverableItem(
            title="End-to-End Checkout & Load Test Suite",
            description="Automated checkout regression tests and peak holiday load benchmarks.",
            category=DeliverableCategory.TESTING,
            source_origin=DeliverableOrigin.AI_SUGGESTED,
            priority=PriorityLevel.HIGH,
            related_requirement_code="REQ-005",
        ),
    ]

    questions = [
        ClientQuestionItem(
            question_text="Should NovaCart allow guest checkout with optional post-purchase registration, or enforce account creation before payment?",
            reason="Resolves the direct contradiction in REQ-201 between mandatory registration and registration-free purchasing.",
            related_requirement_code="REQ-201",
            priority=PriorityLevel.CRITICAL,
            expected_response_type="decision",
        ),
        ClientQuestionItem(
            question_text="Which payment provider(s) (e.g., Stripe, PayPal) and currencies must be integrated for launch?",
            reason="Checkout cannot be built or estimated accurately without a selected payment gateway.",
            related_requirement_code="REQ-101",
            priority=PriorityLevel.CRITICAL,
            expected_response_type="choice",
        ),
        ClientQuestionItem(
            question_text="Does 'live order tracking' require real-time carrier webhook integration or internal order status milestones (Placed -> Packed -> Shipped -> Delivered)?",
            reason="Carrier API integration adds external vendor dependencies and cost compared to milestone tracking.",
            related_requirement_code="REQ-004",
            priority=PriorityLevel.HIGH,
            expected_response_type="specification",
        ),
        ClientQuestionItem(
            question_text="What are the refund, cancellation, and return eligibility rules after an order is placed?",
            reason="Required to design order state transitions and payment refund hooks.",
            related_requirement_code="REQ-102",
            priority=PriorityLevel.HIGH,
            expected_response_type="decision",
        ),
        ClientQuestionItem(
            question_text="What peak concurrent traffic or orders-per-minute target do you expect during holiday sales?",
            reason="Clarifies infrastructure sizing and caching requirements for REQ-005.",
            related_requirement_code="REQ-005",
            priority=PriorityLevel.MEDIUM,
            expected_response_type="specification",
        ),
    ]

    risks = [
        RiskItem(
            name="Checkout Authentication Contradiction",
            category="ambiguity",
            severity=RiskSeverity.CRITICAL,
            reason="Conflicting client statements mandate both required login and guest checkout.",
            potential_impact="Rework across cart ownership, order lookup, and user authentication flows.",
            recommended_action="Confirm guest checkout + optional account claim pattern before sprint 1.",
            related_requirement_code="REQ-201",
            is_source_supported=True,
        ),
        RiskItem(
            name="Unspecified Payment & Tax Compliance Scope",
            category="integration",
            severity=RiskSeverity.CRITICAL,
            reason="No payment gateway, regional tax rules, or PCI boundary defined.",
            potential_impact="Delayed launch and unexpected third-party fee or compliance scope.",
            recommended_action="Select Stripe/hosted checkout and clarify tax/VAT jurisdictions.",
            related_requirement_code="REQ-101",
            is_source_supported=False,
        ),
        RiskItem(
            name="Carrier Tracking Scope Expansion",
            category="scope_expansion",
            severity=RiskSeverity.HIGH,
            reason="'Live order tracking' is open-ended and may imply multi-carrier GPS webhooks.",
            potential_impact="Significant integration complexity and ongoing API subscription costs.",
            recommended_action="Scope Phase 1 to milestone status updates plus carrier tracking URL.",
            related_requirement_code="REQ-004",
            is_source_supported=True,
        ),
        RiskItem(
            name="Unbounded Holiday Traffic Scaling",
            category="timeline",
            severity=RiskSeverity.MEDIUM,
            reason="'Ready to scale for holiday traffic' lacks numeric concurrency targets.",
            potential_impact="Over-engineered infrastructure or checkout bottlenecks during peak load.",
            recommended_action="Establish baseline RPS/concurrent-user SLA and run k6 load tests.",
            related_requirement_code="REQ-005",
            is_source_supported=True,
        ),
    ]

    dependencies = [
        DependencyItem(
            source_node="Authentication & Guest Policy",
            target_node="User Management",
            dependency_type=DependencyType.BLOCKER,
            origin=DependencyOrigin.EXPLICIT,
            explanation="User profile creation depends on resolving mandatory vs guest checkout policy.",
            is_blocker=True,
        ),
        DependencyItem(
            source_node="User Management",
            target_node="Order Management",
            dependency_type=DependencyType.FUNCTIONAL,
            origin=DependencyOrigin.AI_INFERRED,
            explanation="Orders associate with customer accounts or guest email tokens.",
            is_blocker=False,
        ),
        DependencyItem(
            source_node="Order Management",
            target_node="Order Tracking",
            dependency_type=DependencyType.FUNCTIONAL,
            origin=DependencyOrigin.EXPLICIT,
            explanation="Post-checkout tracking displays live status transitions from order records.",
            is_blocker=False,
        ),
        DependencyItem(
            source_node="Payment Gateway",
            target_node="Payment Processing",
            dependency_type=DependencyType.INTEGRATION,
            origin=DependencyOrigin.AI_INFERRED,
            explanation="Checkout cannot confirm orders without a chosen payment provider.",
            is_blocker=True,
        ),
        DependencyItem(
            source_node="Payment Processing",
            target_node="Refund Management",
            dependency_type=DependencyType.TECHNICAL,
            origin=DependencyOrigin.AI_INFERRED,
            explanation="Refund workflows invoke payment transaction reversals via the payment gateway.",
            is_blocker=False,
        ),
        DependencyItem(
            source_node="Product Catalog",
            target_node="Shopping Cart",
            dependency_type=DependencyType.FUNCTIONAL,
            origin=DependencyOrigin.EXPLICIT,
            explanation="Cart items validate SKU availability and pricing from the product catalog.",
            is_blocker=False,
        ),
    ]

    completeness = compute_completeness_report(bucket, deliverables, questions, risks, dependencies)
    brief_sections = build_brief_sections(
        project_name=DEMO_PROJECT_NAME,
        project_summary=DEMO_PROJECT_SUMMARY,
        original_request=DEMO_ORIGINAL_REQUEST,
        bucket=bucket,
        deliverables=deliverables,
        dependencies=dependencies,
        risks=risks,
        questions=questions,
    )

    return StructuredAnalysisOutput(
        project_name=DEMO_PROJECT_NAME,
        project_summary=DEMO_PROJECT_SUMMARY,
        original_request=DEMO_ORIGINAL_REQUEST,
        requirements=bucket,
        deliverables=deliverables,
        client_questions=questions,
        risks=risks,
        dependencies=dependencies,
        completeness=completeness,
        brief_sections=brief_sections,
        stage_timings={"demo_seed": 0.01},
    )
