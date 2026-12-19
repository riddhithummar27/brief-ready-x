"""Application configuration and structured logging for BriefReady X."""

from __future__ import annotations

import json
import logging
import os
import sys
from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Runtime settings loaded from environment variables or .env file."""

    app_name: str = "BriefReady X API"
    app_version: str = "1.0.0"
    environment: str = "development"
    debug: bool = False

    # AI Providers (Backend-only: Groq primary when set, Gemini fallback)
    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-120b"
    groq_base_url: str = "https://api.groq.com/openai/v1"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.6-flash"

    # Supabase PostgreSQL / Auth / Storage
    supabase_url: str = ""
    supabase_service_role_key: str = ""
    supabase_anon_key: str = ""
    supabase_storage_bucket: str = "project-documents"

    # Security & Limits
    allowed_origins: str = "http://localhost:3000,http://127.0.0.1:3000,https://brief-ready-x.vercel.app"
    max_upload_size: int = 10 * 1024 * 1024  # 10 MB
    max_request_chars: int = 80_000
    rate_limit_per_minute: int = 30
    session_secret: str = "briefready-x-local-dev-session-secret-change-in-prod"

    # Local fallback SQLite path when Supabase is not configured
    local_db_path: str = "data/briefready.db"

    # Dedicated Hackathon Judge Demo Account (isolated user_id; resettable baseline)
    demo_account_email: str = "judge-demo@briefreadyx.app"
    demo_account_password: str = "JudgeDemo2026!"
    demo_account_name: str = "Hackathon Judge (Demo)"

    # Optional SMTP settings for sending verification emails
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_pass: str = ""
    smtp_from: str = "noreply@briefready.app"

    model_config = SettingsConfigDict(
        env_file=str(BACKEND_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins(self) -> List[str]:
        origins = [origin.strip() for origin in self.allowed_origins.split(",") if origin.strip()]
        for env_key in ("VERCEL_URL", "VERCEL_BRANCH_URL", "VERCEL_PROJECT_PRODUCTION_URL"):
            host = (os.environ.get(env_key) or "").strip()
            if host:
                origin = host if host.startswith("http") else f"https://{host}"
                if origin not in origins:
                    origins.append(origin)
        return origins

    @property
    def is_groq_configured(self) -> bool:
        key = (self.groq_api_key or "").strip()
        return bool(key and not key.startswith("your_"))

    @property
    def is_gemini_configured(self) -> bool:
        key = (self.gemini_api_key or "").strip()
        return bool(key and not key.startswith("your_"))

    @property
    def is_ai_configured(self) -> bool:
        return self.is_groq_configured or self.is_gemini_configured

    @property
    def is_smtp_configured(self) -> bool:
        return bool((self.smtp_host or "").strip() and (self.smtp_user or "").strip() and (self.smtp_pass or "").strip())

    @property
    def is_supabase_configured(self) -> bool:
        url = (self.supabase_url or "").strip()
        key = (self.supabase_service_role_key or "").strip()
        return bool(
            url
            and key
            and not url.startswith("https://your-project")
            and not key.startswith("your_")
        )


@lru_cache()
def get_settings() -> Settings:
    return Settings()


class JsonFormatter(logging.Formatter):
    """Structured JSON formatter for production observability."""

    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "timestamp": self.formatTime(record, self.datefmt),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }
        if record.exc_info:
            payload["exception"] = self.formatException(record.exc_info)
        return json.dumps(payload)


def configure_logging() -> logging.Logger:
    logger = logging.getLogger("briefready")
    if not logger.handlers:
        handler = logging.StreamHandler(sys.stdout)
        handler.setFormatter(JsonFormatter())
        logger.addHandler(handler)
    logger.setLevel(logging.INFO)
    return logger
