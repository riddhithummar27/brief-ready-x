"""Main FastAPI application for BriefReady X."""

from __future__ import annotations

import os

try:
    import certifi

    os.environ.setdefault("SSL_CERT_FILE", certifi.where())
except Exception:
    pass

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.core.config import configure_logging, get_settings
from app.core.security import limiter
from app.routers import analyze, auth, blueprint, brief_versions, chat, deliverables_questions, issue_exports, projects, requirements, templates

logger = configure_logging()
settings = get_settings()
if settings.environment.lower() == "production" and (
    settings.session_secret == "briefready-x-local-dev-session-secret-change-in-prod"
    or len(settings.session_secret) < 32
):
    raise RuntimeError("Production requires a unique SESSION_SECRET with at least 32 characters.")

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="AI-Powered Project Brief Intelligence & Validation Platform",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s: %s", request.url.path, exc)
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected server error occurred. Please try again."},
    )


@app.get("/api/health", tags=["Health"])
async def health_check():
    live_settings = get_settings()
    active_provider = (
        "groq"
        if live_settings.is_groq_configured
        else ("gemini" if live_settings.is_gemini_configured else "none")
    )
    active_model = (
        live_settings.groq_model
        if live_settings.is_groq_configured
        else (live_settings.gemini_model if live_settings.is_gemini_configured else None)
    )
    return {
        "status": "ok",
        "service": live_settings.app_name,
        "version": live_settings.app_version,
        "environment": live_settings.environment,
        "groq_configured": live_settings.is_groq_configured,
        "gemini_configured": live_settings.is_gemini_configured,
        "ai_configured": live_settings.is_ai_configured,
        "active_ai_provider": active_provider,
        "active_ai_model": active_model,
        "supabase_configured": live_settings.is_supabase_configured,
        "persistence_mode": "supabase" if live_settings.is_supabase_configured else "sqlite_local",
    }


app.include_router(auth.router)
app.include_router(projects.router)
app.include_router(analyze.router)
app.include_router(requirements.router)
app.include_router(deliverables_questions.router)
app.include_router(brief_versions.router)
app.include_router(blueprint.router)
app.include_router(chat.router)
app.include_router(templates.router)
app.include_router(issue_exports.router)
