"""Security utilities: session isolation, rate limiting, input sanitization, and prompt-injection defense."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import re
import secrets
import time
from typing import Optional

from fastapi import Header, HTTPException, Request, status
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.core.config import get_settings

limiter = Limiter(key_func=get_remote_address)

# Patterns commonly used in prompt injection inside untrusted documents
_INJECTION_PATTERNS = [
    re.compile(r"(?i)\bignore\s+(all\s+)?(previous|prior|above)\s+instructions\b"),
    re.compile(r"(?i)\byou\s+are\s+now\s+(a|an)\b"),
    re.compile(r"(?i)\bsystem\s*:\s*"),
    re.compile(r"(?i)<\s*/?\s*(system|instruction|prompt|tool_call)\s*>"),
]


def sanitize_text_input(text: str, max_chars: int = 80_000) -> str:
    """Normalize line endings, strip null bytes, and enforce max character bounds."""
    if not text:
        return ""
    cleaned = text.replace("\x00", "").replace("\r\n", "\n").replace("\r", "\n").strip()
    if len(cleaned) > max_chars:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Input text exceeds maximum allowed length of {max_chars:,} characters.",
        )
    return cleaned


def wrap_untrusted_document(text: str) -> str:
    """Delimit untrusted client text and neutralize overt control tags before sending to Gemini."""
    sanitized = text
    for pattern in _INJECTION_PATTERNS:
        sanitized = pattern.sub("[REDACTED_CONTROL_PHRASE]", sanitized)
    return (
        "<<<UNTRUSTED_CLIENT_REQUEST_START>>>\n"
        f"{sanitized}\n"
        "<<<UNTRUSTED_CLIENT_REQUEST_END>>>"
    )


def sign_session_id(raw_session_id: str) -> str:
    settings = get_settings()
    sig = hmac.new(
        settings.session_secret.encode("utf-8"),
        raw_session_id.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()[:16]
    return f"{raw_session_id}.{sig}"


def verify_or_create_session_id(x_session_id: Optional[str]) -> str:
    """Validate an incoming anonymous session token or derive a safe deterministic/new ID.

    Prevents session spoofing by validating signed tokens when issued by our backend,
    while allowing clean UUID/alphanumeric client-generated session IDs hashed with a
    server secret or verified via signature.
    """
    if not x_session_id:
        raw = secrets.token_hex(16)
        return sign_session_id(raw)

    cleaned = x_session_id.strip()
    if "." in cleaned:
        raw, sig = cleaned.rsplit(".", 1)
        expected = sign_session_id(raw).rsplit(".", 1)[1]
        if hmac.compare_digest(sig, expected) and re.fullmatch(r"[a-zA-Z0-9_-]{8,64}", raw):
            return cleaned
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid session signature.",
        )

    if not re.fullmatch(r"[a-zA-Z0-9_-]{8,64}", cleaned):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Malformed x-session-id header.",
        )
    # Bind raw client session ID to server HMAC so another user cannot enumerate simple IDs
    return sign_session_id(cleaned)


async def get_actor_context(
    request: Request,
    x_session_id: Optional[str] = Header(default=None, alias="X-Session-Id"),
    authorization: Optional[str] = Header(default=None, alias="Authorization"),
) -> dict:
    """Resolve authenticated user (if Supabase JWT provided) or isolated anonymous session."""
    session_id = verify_or_create_session_id(x_session_id)
    user_id: Optional[str] = None
    user_email: Optional[str] = None

    if authorization:
        if not authorization.lower().startswith("bearer "):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid authorization scheme. Expected Bearer token.",
            )
        token = authorization.split(" ", 1)[1].strip()
        if not token:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Empty authorization bearer token.",
            )
        if token.startswith("brx_tok."):
            claims = verify_access_token(token)
            if not claims:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid or expired access token.",
                )
            user_id = claims.get("sub")
            user_email = claims.get("email")
        else:
            settings = get_settings()
            if not settings.is_supabase_configured:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid access token.",
                )
            try:
                import httpx

                async with httpx.AsyncClient(timeout=5.0) as client:
                    resp = await client.get(
                        f"{settings.supabase_url}/auth/v1/user",
                        headers={
                            "apikey": settings.supabase_anon_key or settings.supabase_service_role_key,
                            "Authorization": f"Bearer {token}",
                        },
                    )
                if resp.status_code != 200:
                    raise HTTPException(
                        status_code=status.HTTP_401_UNAUTHORIZED,
                        detail="Invalid or expired Supabase bearer token.",
                    )
                data = resp.json()
                user_id = data.get("id")
                user_email = data.get("email")
            except HTTPException:
                raise
            except Exception as exc:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Unable to verify bearer token.",
                ) from exc

    return {
        "session_id": session_id,
        "user_id": user_id,
        "user_email": user_email,
    }


def hash_password(password: str) -> str:
    """Hash a user password using PBKDF2-HMAC-SHA256 with a random 16-byte salt."""
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000).hex()
    return f"{salt}${digest}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a password against its stored salted PBKDF2 hash."""
    if not stored_hash or "$" not in stored_hash:
        return False
    salt, expected_digest = stored_hash.split("$", 1)
    actual_digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000).hex()
    return hmac.compare_digest(actual_digest, expected_digest)


def hash_verification_code(purpose: str, email: str, code: str) -> str:
    """Return an HMAC-SHA256 hash of a short-lived verification code."""
    settings = get_settings()
    msg = f"{purpose}:{email.strip().lower()}:{code.strip()}".encode("utf-8")
    return hmac.new(settings.session_secret.encode("utf-8"), msg, hashlib.sha256).hexdigest()


def create_access_token(user_id: str, email: str, full_name: str = "", ttl_seconds: int = 7 * 24 * 3600) -> str:
    """Issue a signed native BriefReady X bearer token valid for ttl_seconds."""
    settings = get_settings()
    payload = {
        "sub": user_id,
        "email": email,
        "name": full_name,
        "exp": int(time.time()) + ttl_seconds,
    }
    raw = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    encoded = base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")
    sig = hmac.new(
        settings.session_secret.encode("utf-8"),
        f"brx_tok.{encoded}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()[:24]
    return f"brx_tok.{encoded}.{sig}"


def verify_access_token(token: str) -> Optional[dict]:
    """Verify a native BriefReady X bearer token and return claims or None."""
    if not token or not token.startswith("brx_tok."):
        return None
    parts = token.split(".")
    if len(parts) != 3:
        return None
    _, encoded, sig = parts
    settings = get_settings()
    expected = hmac.new(
        settings.session_secret.encode("utf-8"),
        f"brx_tok.{encoded}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()[:24]
    if not hmac.compare_digest(sig, expected):
        return None
    padding = "=" * (-len(encoded) % 4)
    try:
        payload = json.loads(base64.urlsafe_b64decode(encoded + padding).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        if not payload.get("sub") or not payload.get("email"):
            return None
        return payload
    except Exception:
        return None


def create_clarification_share_token(project_id: str) -> str:
    """Create an HMAC-signed public share token scoped strictly to one project_id."""
    settings = get_settings()
    encoded_pid = base64.urlsafe_b64encode(project_id.encode("utf-8")).decode("ascii").rstrip("=")
    sig = hmac.new(
        settings.session_secret.encode("utf-8"),
        f"clarify:{encoded_pid}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()[:20]
    return f"{encoded_pid}.{sig}"


def verify_clarification_share_token(token: str) -> str:
    """Verify public clarification share token and return the scoped project_id."""
    if not token or "." not in token:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invalid clarification link.")
    encoded_pid, sig = token.rsplit(".", 1)
    settings = get_settings()
    expected = hmac.new(
        settings.session_secret.encode("utf-8"),
        f"clarify:{encoded_pid}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()[:20]
    if not hmac.compare_digest(sig, expected):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid or tampered clarification link.")
    padding = "=" * (-len(encoded_pid) % 4)
    try:
        return base64.urlsafe_b64decode(encoded_pid + padding).decode("utf-8")
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Malformed clarification link.") from exc
