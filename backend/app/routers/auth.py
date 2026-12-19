"""Authentication, Sign-Up, Login, and Email/OTP Verification endpoints."""

from __future__ import annotations

import logging
import re

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field, field_validator

from app.core.config import get_settings
from app.core.security import get_actor_context, limiter
from app.db.repository import BriefRepository, get_repository
from app.services.collaboration_service import send_smtp_email

logger = logging.getLogger("briefready.auth")

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

_EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")


def _validate_email(val: str) -> str:
    cleaned = (val or "").strip().lower()
    if not _EMAIL_RE.fullmatch(cleaned):
        raise ValueError("Please enter a valid email address.")
    return cleaned


class SignupRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=200)
    password: str = Field(..., min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def check_email(cls, v: str) -> str:
        return _validate_email(v)

    @field_validator("password")
    @classmethod
    def check_password_strength(cls, v: str) -> str:
        if not any(c.isdigit() for c in v) or not any(c.isalpha() for c in v):
            raise ValueError("Password must be at least 8 characters and include letters and a number.")
        return v


class VerifyEmailRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=200)
    code: str = Field(..., min_length=6, max_length=12)

    @field_validator("email")
    @classmethod
    def check_email(cls, v: str) -> str:
        return _validate_email(v)


class ResendCodeRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=200)

    @field_validator("email")
    @classmethod
    def check_email(cls, v: str) -> str:
        return _validate_email(v)


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=200)
    password: str = Field(..., min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def check_email(cls, v: str) -> str:
        return _validate_email(v)


class ForgotPasswordRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=200)

    @field_validator("email")
    @classmethod
    def check_email(cls, v: str) -> str:
        return _validate_email(v)


class ResetPasswordRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=200)
    code: str = Field(..., min_length=6, max_length=12)
    new_password: str = Field(..., min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def check_email(cls, v: str) -> str:
        return _validate_email(v)

    @field_validator("new_password")
    @classmethod
    def check_password_strength(cls, v: str) -> str:
        if not any(c.isdigit() for c in v) or not any(c.isalpha() for c in v):
            raise ValueError("Password must be at least 8 characters and include letters and a number.")
        return v


class ProfileUpdateRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    username: str = Field(..., min_length=3, max_length=24, pattern=r"^[A-Za-z0-9_]+$")
    current_password: str = Field(..., min_length=1, max_length=128)


class EmailChangeRequest(BaseModel):
    new_email: str = Field(..., min_length=5, max_length=200)
    current_password: str = Field(..., min_length=1, max_length=128)

    @field_validator("new_email")
    @classmethod
    def check_email(cls, v: str) -> str:
        return _validate_email(v)


class EmailChangeConfirmRequest(BaseModel):
    code: str = Field(..., min_length=6, max_length=12)


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)

    @field_validator("new_password")
    @classmethod
    def check_password_strength(cls, v: str) -> str:
        if not any(c.isdigit() for c in v) or not any(c.isalpha() for c in v):
            raise ValueError("Password must be at least 8 characters and include letters and a number.")
        return v


def _try_send_otp_email(to_email: str, subject: str, body_text: str) -> bool:
    settings = get_settings()
    if not settings.is_smtp_configured:
        return False
    try:
        result = send_smtp_email(to_email=to_email, subject=subject, body_text=body_text)
        return bool(result.get("sent"))
    except Exception as exc:
        logger.warning("SMTP email delivery failed (falling back to in-app code): %s", exc)
        return False


@router.post("/signup", status_code=status.HTTP_201_CREATED)
@limiter.limit("15/minute")
async def signup(
    request: Request,
    body: SignupRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    reg = repo.register_user(body.full_name, body.email, body.password, actor["session_id"])
    return {
        "user": reg["user"],
        "access_token": reg["access_token"],
        "requires_verification": False,
        "message": f"Account created! Welcome to BriefReady X, {reg['user'].get('full_name') or body.email}.",
    }


@router.post("/verify-email")
@limiter.limit("20/minute")
async def verify_email(
    request: Request,
    body: VerifyEmailRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    res = repo.verify_user_email(body.email, body.code, actor["session_id"])
    return {
        "verified": True,
        "user": res["user"],
        "access_token": res["access_token"],
        "message": "Email verified successfully. Welcome to BriefReady X!",
    }


@router.post("/resend-code")
@limiter.limit("10/minute")
async def resend_verification_code(
    request: Request,
    body: ResendCodeRequest,
    repo: BriefRepository = Depends(get_repository),
):
    res = repo.resend_verification_code(body.email)
    code = res["verification_code"]
    emailed = _try_send_otp_email(
        body.email,
        "New BriefReady X verification code",
        f"Your new BriefReady X verification code is: {code}\n\nExpires in {res['expires_in_minutes']} minutes.",
    )
    payload = {
        "user": res["user"],
        "expires_in_minutes": res["expires_in_minutes"],
        "delivery_mode": "email" if emailed else "in_app",
        "message": (
            f"A new verification code was sent to {body.email}."
            if emailed
            else f"New 6-digit verification code generated for {body.email}."
        ),
    }
    if not emailed:
        payload["verification_code"] = code
    return payload


@router.post("/login")
@limiter.limit("20/minute")
async def login(
    request: Request,
    body: LoginRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    res = repo.authenticate_user(body.email, body.password, actor["session_id"])
    settings = get_settings()
    is_demo_account = res["user"]["email"].strip().lower() == settings.demo_account_email.strip().lower()
    return {
        "user": res["user"],
        "access_token": res["access_token"],
        "is_demo_account": is_demo_account,
        "message": f"Welcome back, {res['user'].get('full_name') or res['user']['email']}!",
    }


@router.post("/demo-login")
@limiter.limit("20/minute")
async def demo_login(
    request: Request,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    """One-click sign in into the isolated Hackathon Judge Demo account."""
    res = repo.authenticate_demo_user(actor["session_id"])
    return {
        "user": res["user"],
        "access_token": res["access_token"],
        "is_demo_account": True,
        "message": "Signed in to the Hackathon Judge Demo Account.",
    }


@router.post("/demo-reset")
@limiter.limit("10/minute")
async def demo_reset(
    request: Request,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    """Reset ONLY the isolated Hackathon Judge Demo account projects back to baseline."""
    res = repo.reset_demo_account_data(actor)
    return {
        **res,
        "message": f"Demo workspace reset cleanly ({res['projects_count']} baseline projects restored).",
    }


@router.post("/forgot-password")
@limiter.limit("10/minute")
async def forgot_password(
    request: Request,
    body: ForgotPasswordRequest,
    repo: BriefRepository = Depends(get_repository),
):
    res = repo.request_password_reset(body.email)
    code = res["reset_code"]
    emailed = _try_send_otp_email(
        body.email,
        "BriefReady X password reset verification code",
        f"Your BriefReady X password reset code is: {code}\n\nExpires in {res['expires_in_minutes']} minutes.",
    )
    payload = {
        "email": res["email"],
        "expires_in_minutes": res["expires_in_minutes"],
        "delivery_mode": "email" if emailed else "in_app",
        "message": (
            f"Password reset verification code sent to {body.email}."
            if emailed
            else f"Enter the 6-digit reset verification code for {body.email}."
        ),
    }
    if not emailed:
        payload["reset_code"] = code
    return payload


@router.post("/reset-password")
@limiter.limit("15/minute")
async def reset_password(
    request: Request,
    body: ResetPasswordRequest,
    repo: BriefRepository = Depends(get_repository),
):
    res = repo.confirm_password_reset(body.email, body.code, body.new_password)
    return {
        "reset": True,
        "user": res["user"],
        "message": "Password updated successfully. You can now sign in.",
    }


@router.get("/me")
async def get_current_user(
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    uid = actor.get("user_id")
    if not uid:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated.")
    user = repo.get_user_by_id(uid)
    if not user:
        return {
            "user": {
                "id": uid,
                "email": actor.get("user_email") or "",
                "full_name": "",
                "email_verified": True,
            }
        }
    return {"user": user}


@router.patch("/profile")
async def update_profile(
    body: ProfileUpdateRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    user_id = actor.get("user_id")
    if not user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Sign in to update account settings.")
    result = repo.update_user_profile(str(user_id), body.full_name, body.username, body.current_password)
    return {**result, "message": "Profile updated."}


@router.post("/change-email")
@limiter.limit("5/minute")
async def start_email_change(
    request: Request,
    body: EmailChangeRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    user_id = actor.get("user_id")
    if not user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Sign in to update account settings.")
    result = repo.start_user_email_change(str(user_id), body.new_email, body.current_password)
    sent = _try_send_otp_email(
        body.new_email,
        "Verify your new BriefReady X email",
        f"Your email-change verification code is: {result['verification_code']}\n\nThis code expires in {result['expires_in_minutes']} minutes. If you did not request this, ignore this email.",
    )
    return {
        "user": result["user"],
        "delivery_mode": "email" if sent else "in_app",
        "expires_in_minutes": result["expires_in_minutes"],
        "verification_code": None if sent else result["verification_code"],
        "message": f"Verification code sent to {body.new_email}." if sent else "Email delivery is not configured; enter the in-app verification code to finish the change.",
    }


@router.post("/confirm-email-change")
@limiter.limit("10/minute")
async def confirm_email_change(
    request: Request,
    body: EmailChangeConfirmRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    user_id = actor.get("user_id")
    if not user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Sign in to update account settings.")
    result = repo.confirm_user_email_change(str(user_id), body.code)
    return {**result, "message": "Email address verified and updated."}


@router.post("/change-password")
@limiter.limit("5/minute")
async def change_password(
    request: Request,
    body: PasswordChangeRequest,
    actor: dict = Depends(get_actor_context),
    repo: BriefRepository = Depends(get_repository),
):
    user_id = actor.get("user_id")
    if not user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Sign in to update account settings.")
    repo.change_user_password(str(user_id), body.current_password, body.new_password)
    return {"changed": True, "message": "Password changed successfully."}
