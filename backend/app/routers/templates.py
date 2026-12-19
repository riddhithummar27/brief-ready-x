from fastapi import APIRouter

from app.services.project_templates import list_demo_scenarios, list_project_templates

router = APIRouter(prefix="/api", tags=["Project Templates"])


@router.get("/project-templates")
async def get_project_templates():
    return {"templates": list_project_templates()}


@router.get("/demo-scenarios")
async def get_demo_scenarios():
    return {"scenarios": list_demo_scenarios()}
