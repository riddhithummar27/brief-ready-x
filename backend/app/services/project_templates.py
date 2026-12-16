"""Curated starting points that help teams ask better domain questions."""

from typing import Any, Dict, List


PROJECT_TEMPLATES: List[Dict[str, Any]] = [
    {
        "id": "ecommerce",
        "name": "E-commerce",
        "category": "E-Commerce & Marketplace",
        "description": "Clarify the buying journey, operations, and customer policies.",
        "clarification_focus": [
            "Catalog and inventory ownership",
            "Payment provider, currencies, refunds, and chargebacks",
            "Shipping regions, carriers, and order status events",
            "Guest checkout, account roles, and report access",
        ],
    },
    {
        "id": "saas",
        "name": "SaaS product",
        "category": "SaaS Web Application",
        "description": "Surface tenant, subscription, access, and service expectations.",
        "clarification_focus": [
            "Workspace and tenant boundaries",
            "Plans, trials, billing changes, and cancellation",
            "Roles, single sign-on, and account recovery",
            "Availability, support, data export, and retention",
        ],
    },
    {
        "id": "mobile-app",
        "name": "Mobile app",
        "category": "Mobile Application",
        "description": "Clarify platforms, device behavior, and app release needs.",
        "clarification_focus": [
            "iOS, Android, and minimum supported versions",
            "Offline behavior, sync, and push notifications",
            "Permissions, accessibility, and device integrations",
            "App Store release ownership and update cadence",
        ],
    },
]


def list_project_templates() -> List[Dict[str, Any]]:
    return PROJECT_TEMPLATES
