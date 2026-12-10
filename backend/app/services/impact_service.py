"""Impact Preview service: evaluates proposed requirement changes with transparent assumptions."""

from __future__ import annotations

import json
from typing import Any, Dict

from app.core.security import sanitize_text_input
from app.services.gemini_client import generate_structured_json


async def evaluate_impact_preview(project_detail: Dict[str, Any], proposed_change: str) -> Dict[str, Any]:
    clean_change = sanitize_text_input(proposed_change, 1500)
    proj = project_detail["project"]

    system_instruction = (
        "You are an engineering estimation & scope impact analyst inside BriefReady X. "
        "Evaluate the proposed scope change against the current project brief. "
        "Always state transparent estimation assumptions and explicitly note that AI effort/timeline deltas "
        "are planning heuristics, NOT guaranteed exact delivery estimates."
    )

    context_summary = json.dumps(
        {
            "project_name": proj["name"],
            "category": proj["category"],
            "current_requirements": [
                {"code": r["code"], "title": r["title"], "classification": r["classification"], "priority": r["priority"]}
                for r in project_detail["requirements"]
            ],
            "current_deliverables": [d["title"] for d in project_detail["deliverables"]],
            "current_dependencies": [
                f"{dp['source_node']} -> {dp['target_node']}" for dp in project_detail["dependencies"]
            ],
        },
        indent=2,
    )

    prompt = f"""
CURRENT PROJECT STATE:
{context_summary}

PROPOSED CHANGE:
"{clean_change}"

Return JSON with this exact schema:
{{
  "proposed_change": "{clean_change}",
  "scope_delta": "Summary of added/modified functional scope",
  "effort_estimate": {{
    "delta_story_points": "+8 to +13 points (heuristic)",
    "engineering_days_range": "3-5 engineering days",
    "confidence_note": "Approximate heuristic assuming standard team velocity and no hidden legacy constraints."
  }},
  "complexity_shift": "Low -> Medium | Medium -> High | etc.",
  "testing_impact": ["List of new test scenarios required"],
  "new_or_affected_dependencies": ["Dependency impact items"],
  "timeline_impact": "Estimated schedule shift with caveat",
  "side_by_side_comparison": [
    {{"dimension": "Scope", "original": "...", "proposed": "..."}},
    {{"dimension": "Security & Auth", "original": "...", "proposed": "..."}},
    {{"dimension": "Testing Surface", "original": "...", "proposed": "..."}},
    {{"dimension": "Dependencies", "original": "...", "proposed": "..."}}
  ],
  "transparent_assumptions": [
    "Explicit assumption 1",
    "Explicit assumption 2"
  ],
  "recommended_client_questions": ["Question to confirm before approving change"]
}}
"""
    return await generate_structured_json(system_instruction, prompt, temperature=0.2)
