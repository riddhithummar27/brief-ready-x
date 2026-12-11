"""Deterministic completeness scoring calibration and security/anti-inflation tests (Phase 2 Task 1)."""

from __future__ import annotations

import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.schemas.analysis import (
    DeliverableCategory,
    DeliverableItem,
    DeliverableOrigin,
    DependencyItem,
    DependencyOrigin,
    DependencyType,
    EvidenceItem,
    PriorityLevel,
    RequirementClassification,
    RequirementItem,
    RequirementsBucket,
    RequirementStatus,
    RiskItem,
    RiskSeverity,
)
from app.services.analysis_pipeline import compute_completeness_report, filter_minor_engineering_missing


def _req(
    code: str,
    title: str,
    desc: str,
    cls: RequirementClassification,
    req_type: str = "functional",
    prio: PriorityLevel = PriorityLevel.HIGH,
    status: RequirementStatus = RequirementStatus.OPEN,
) -> RequirementItem:
    return RequirementItem(
        id=code,
        code=code,
        title=title,
        description=desc,
        requirement_type=req_type,
        classification=cls,
        evidence=[EvidenceItem(quote=title if cls != RequirementClassification.MISSING else "[Absent from original request]", verified_in_source=True)],
        reasoning="Deterministic test fixture.",
        priority=prio,
        confidence=0.9,
        status=status,
        evidence_verified=True,
    )


def test_deterministic_scoring_four_calibration_tiers():
    # 1. Completely vague project -> very low readiness (< 25)
    vague_bucket = RequirementsBucket(
        confirmed=[],
        unclear=[
            _req("REQ-001", "Modern UI similar to Uber", "Build modern sleek UI", RequirementClassification.UNCLEAR, "ux"),
            _req("REQ-002", "Fast high availability", "Website should never go down", RequirementClassification.UNCLEAR, "non_functional"),
            _req("REQ-003", "Real-time GPS tracking", "Live real-time tracking", RequirementClassification.UNCLEAR, "functional"),
            _req("REQ-004", "AI chatbot", "Smart AI assistant", RequirementClassification.UNCLEAR, "integration"),
        ],
        missing=[
            _req("REQ-101", "Payment Gateway", "Gateway missing", RequirementClassification.MISSING, "integrations", PriorityLevel.CRITICAL),
            _req("REQ-102", "Auth & Security", "Security missing", RequirementClassification.MISSING, "security", PriorityLevel.CRITICAL),
            _req("REQ-103", "Cloud Hosting", "Hosting missing", RequirementClassification.MISSING, "infrastructure", PriorityLevel.HIGH),
            _req("REQ-104", "Performance SLA", "Concurrency missing", RequirementClassification.MISSING, "performance", PriorityLevel.HIGH),
            _req("REQ-105", "Timeline Phasing", "Launch schedule missing", RequirementClassification.MISSING, "timeline", PriorityLevel.HIGH),
        ],
    )
    vague_risks = [
        RiskItem(name="Impossible Budget", category="budget_feasibility", severity=RiskSeverity.CRITICAL, is_source_supported=True),
        RiskItem(name="Impossible Timeline", category="timeline", severity=RiskSeverity.CRITICAL, is_source_supported=True),
    ]
    vague_deps = [
        DependencyItem(source_node="Payment", target_node="Checkout", dependency_type=DependencyType.BLOCKER, is_blocker=True),
        DependencyItem(source_node="GPS", target_node="Tracking", dependency_type=DependencyType.BLOCKER, is_blocker=True),
    ]
    vague_score = compute_completeness_report(vague_bucket, [], [], vague_risks, vague_deps).score

    # 2. Partially specified project (clear core features, yet critical ambiguities, missing vendors & feasibility gaps)
    partial_bucket = RequirementsBucket(
        confirmed=[
            _req("REQ-001", "Browse & Search Catalog", "Browse products, filter categories, search, add to cart", RequirementClassification.CONFIRMED),
            _req("REQ-002", "User Accounts & Guest Checkout", "Create accounts and checkout as guests", RequirementClassification.CONFIRMED),
            _req("REQ-003", "Admin Dashboard", "Manage products, inventory, orders, and discounts", RequirementClassification.CONFIRMED),
            _req("REQ-004", "Return Policy", "Return products within 30 days except sale items", RequirementClassification.CONFIRMED, "business_rule"),
            _req("REQ-005", "Free Delivery Threshold", "Free delivery on orders above ₹499", RequirementClassification.CONFIRMED, "business_rule"),
        ],
        unclear=[
            _req("REQ-006", "International INR Pricing", "Support international customers with INR prices", RequirementClassification.UNCLEAR, "business_rule"),
            _req("REQ-007", "Real-Time Order Tracking", "Real-time order tracking without carrier", RequirementClassification.UNCLEAR, "functional"),
            _req("REQ-008", "50,000 Daily Users", "Expect 50,000 daily users without concurrency", RequirementClassification.UNCLEAR, "non_functional"),
        ],
        missing=[
            _req("REQ-101", "Payment Gateway Selection", "Gateway missing", RequirementClassification.MISSING, "integrations", PriorityLevel.CRITICAL),
            _req("REQ-102", "Logistics Partner", "Delivery carrier missing", RequirementClassification.MISSING, "integrations", PriorityLevel.CRITICAL),
            _req("REQ-103", "Security & Compliance", "PCI-DSS / DPDP missing", RequirementClassification.MISSING, "security", PriorityLevel.HIGH),
        ],
    )
    partial_score = compute_completeness_report(partial_bucket, [], [], vague_risks, vague_deps).score

    # 3. Well-specified project (concrete specs, minor medium open items only, no critical risks)
    well_bucket = RequirementsBucket(
        confirmed=[
            _req("REQ-001", "Next.js + FastAPI + PostgreSQL Stack", "Built with Next.js, FastAPI, PostgreSQL on AWS RDS", RequirementClassification.CONFIRMED, "technical"),
            _req("REQ-002", "99.9% Uptime SLA & Backups", "99.9% uptime SLA with 15 min RTO and 1 hour RPO", RequirementClassification.CONFIRMED, "non_functional"),
            _req("REQ-003", "Google Workspace OAuth2 & RBAC", "OAuth2 login with Admin/Viewer RBAC and MFA", RequirementClassification.CONFIRMED, "security"),
            _req("REQ-004", "Stripe Checkout Integration", "Stripe Checkout USD with webhooks and PCI-DSS SAQ-A", RequirementClassification.CONFIRMED, "integration"),
            _req("REQ-005", "Load Benchmark 200 Concurrent Users", "Support 200 peak concurrent users at <300ms p95 via k6", RequirementClassification.CONFIRMED, "non_functional"),
            _req("REQ-006", "10-Week Timeline & $28,000 Budget", "10-week phased timeline with $28,000 build + $400/mo OPEX", RequirementClassification.CONFIRMED, "business_rule"),
        ],
        unclear=[],
        missing=[
            _req("REQ-101", "Invoice Tax Rule Variant", "Specify tax exemption format", RequirementClassification.MISSING, "business_rules", PriorityLevel.MEDIUM),
        ],
    )
    well_score = compute_completeness_report(well_bucket, [], [], [], []).score

    # 4. Fully specified project (0 unclear, 0 missing, 0 contradictions, 0 open risks)
    full_bucket = RequirementsBucket(
        confirmed=list(well_bucket.confirmed) + [
            _req("REQ-007", "US State Tax Rules", "Apply Stripe Tax rules per billing state", RequirementClassification.CONFIRMED, "business_rule"),
        ],
        unclear=[],
        missing=[],
    )
    full_score = compute_completeness_report(full_bucket, [], [], [], []).score

    assert vague_score < 25, f"Vague score should be <25, got {vague_score}"
    assert vague_score < partial_score < well_score < full_score
    assert 25 <= partial_score <= 48, f"Partial score expected 25..48, got {partial_score}"
    assert 75 <= well_score <= 94, f"Well-specified score expected 75..94, got {well_score}"
    assert full_score >= 90, f"Fully specified score expected >=90, got {full_score}"


def test_scoring_rules_anti_inflation_minor_vs_critical_and_determinism():
    # AI-generated deliverables/speculative risks + minor dev tooling must NOT penalize like critical missing business rules
    base_confirmed = [
        _req("REQ-001", "OAuth2 RBAC Security", "Google OAuth2 with Admin/User RBAC and MFA", RequirementClassification.CONFIRMED, "security"),
        _req("REQ-002", "Stripe Checkout", "Stripe Checkout USD with webhook idempotency", RequirementClassification.CONFIRMED, "integration"),
        _req("REQ-003", "PostgreSQL Stack", "Next.js + FastAPI + PostgreSQL with 99.9% uptime SLA", RequirementClassification.CONFIRMED, "technical"),
    ]
    with_ai_recs_and_minor = RequirementsBucket(
        confirmed=base_confirmed,
        missing=[
            _req("REQ-101", "Linter formatting convention", "ESLint vs Prettier settings", RequirementClassification.MISSING, "technical", PriorityLevel.LOW),
            _req("REQ-102", "ORM migration runner", "Select Alembic vs SQLAlchemy", RequirementClassification.MISSING, "technical", PriorityLevel.MEDIUM),
        ],
    )
    # filter_minor_engineering_missing must remove internal dev-tooling defaults from missing client requirements
    filtered = filter_minor_engineering_missing(with_ai_recs_and_minor.confirmed + with_ai_recs_and_minor.missing)
    assert all(r.classification != RequirementClassification.MISSING for r in filtered)

    ai_delivs = [
        DeliverableItem(
            title="AI-Suggested CI/CD Tests",
            category=DeliverableCategory.TESTING,
            source_origin=DeliverableOrigin.AI_SUGGESTED,
        )
    ]
    speculative_risks = [
        RiskItem(
            name="Preventive General Risk",
            category="scope_expansion",
            severity=RiskSeverity.HIGH,
            is_source_supported=False,
        )
    ]
    score_minor_plus_ai = compute_completeness_report(with_ai_recs_and_minor, ai_delivs, [], speculative_risks, []).score

    with_critical_missing = RequirementsBucket(
        confirmed=base_confirmed,
        missing=[
            _req("REQ-101", "Payment Settlement & Gateway Rules", "Gateway missing", RequirementClassification.MISSING, "integrations", PriorityLevel.CRITICAL),
            _req("REQ-102", "Regional Privacy Compliance (DPDP)", "Privacy compliance missing", RequirementClassification.MISSING, "security", PriorityLevel.CRITICAL),
        ],
    )
    score_critical = compute_completeness_report(with_critical_missing, [], [], [], []).score
    assert score_minor_plus_ai > score_critical + 15

    # Anti-count-inflation: adding 20 repetitive vague confirmed items does NOT boost score past a clean concise spec
    bloated_confirmed = [
        _req(f"REQ-{i:03d}", "General Portal Feature", "Portal page exists", RequirementClassification.CONFIRMED)
        for i in range(1, 21)
    ]
    bloated_bucket = RequirementsBucket(
        confirmed=bloated_confirmed,
        unclear=[
            _req("REQ-050", "Unclear Scale", "Support 50k daily users", RequirementClassification.UNCLEAR, "non_functional"),
            _req("REQ-051", "Unclear Tracking", "Real-time updates", RequirementClassification.UNCLEAR, "functional"),
        ],
        missing=[
            _req("REQ-101", "Security Controls", "Missing auth/security", RequirementClassification.MISSING, "security", PriorityLevel.CRITICAL),
        ],
    )
    bloated_score = compute_completeness_report(bloated_bucket, [], [], [], []).score
    assert bloated_score < 60, f"Repetitive confirmed items inflated score to {bloated_score}"

    # Determinism check: identical inputs always produce identical score and category breakdown
    first = compute_completeness_report(with_critical_missing, ai_delivs, [], speculative_risks, [])
    second = compute_completeness_report(with_critical_missing, ai_delivs, [], speculative_risks, [])
    assert first.model_dump() == second.model_dump()
