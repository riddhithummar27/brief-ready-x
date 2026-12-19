"""LLM client supporting fast Groq OpenAI-compatible inference with Google Gemini fallback."""

from __future__ import annotations

import asyncio
import json
import logging
import os
import re
import time
from typing import Any, Dict, Iterable, List, Optional

try:
    import certifi
    _CA_BUNDLE: Any = certifi.where()
    os.environ["SSL_CERT_FILE"] = _CA_BUNDLE
    os.environ["REQUESTS_CA_BUNDLE"] = _CA_BUNDLE
except Exception:
    _CA_BUNDLE = True

import httpx
from google import genai
from google.genai import types

from app.core.config import get_settings

logger = logging.getLogger("briefready.llm")

FALLBACK_GROQ_MODELS = (
    "openai/gpt-oss-120b",
    "openai/gpt-oss-20b",
    "qwen/qwen3.8-27b",
)

FALLBACK_GEMINI_MODELS = (
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-3.6-flash",
)

VISION_GEMINI_MODELS = (
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-3.1-flash-lite",
)

_GROQ_COOLDOWN_UNTIL: Dict[str, float] = {}


class GeminiUnavailableError(RuntimeError):
    """Raised when no AI provider API key is configured or the provider cannot be reached."""


def _strip_json_fences(raw: str) -> str:
    text = re.sub(r"<think>.*?</think>", "", raw or "", flags=re.DOTALL | re.IGNORECASE).strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    return text.strip()


def _parse_json_object(raw_text: str) -> Dict[str, Any]:
    cleaned = _strip_json_fences(raw_text)
    try:
        parsed = json.loads(cleaned)
    except json.JSONDecodeError:
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start == -1 or end <= start:
            raise
        parsed = json.loads(cleaned[start : end + 1])
    if not isinstance(parsed, dict):
        raise ValueError("Model returned JSON that is not an object.")
    return parsed


def _get_client() -> genai.Client:
    settings = get_settings()
    if not settings.is_gemini_configured:
        raise GeminiUnavailableError(
            "No AI provider key is configured. Set GROQ_API_KEY or GEMINI_API_KEY (Groq / Google Gemini) in the backend environment to run live AI analysis."
        )
    return genai.Client(api_key=settings.gemini_api_key, http_options={"timeout": 18000})


def _candidate_models(primary: str, fallbacks: Iterable[str]) -> List[str]:
    ordered: List[str] = []
    for m in (primary, *fallbacks):
        name = (m or "").strip()
        if name and name not in ordered:
            ordered.append(name)
    return ordered


def _is_model_fallback_error(exc: Exception) -> bool:
    msg = f"{type(exc).__name__} {exc}".upper()
    return any(
        code in msg
        for code in (
            "503",
            "UNAVAILABLE",
            "404",
            "NOT_FOUND",
            "429",
            "413",
            "RESOURCE_EXHAUSTED",
            "502",
            "500",
            "504",
            "DEADLINE_EXCEEDED",
            "10054",
            "TIMEOUT",
            "DISCONNECTED",
            "PROTOCOLERROR",
            "CONNECTERROR",
        )
    )


def _parse_retry_after_seconds(msg: str, default_sec: float = 12.0) -> float:
    if "tokens per day" in msg.lower() or "(tpd)" in msg.lower():
        return 600.0
    m_min = re.search(r"try again in\s+(\d+)m(?:(\d+(?:\.\d+)?)s)?", msg, re.IGNORECASE)
    if m_min:
        mins = float(m_min.group(1))
        secs = float(m_min.group(2) or 0.0)
        return max(1.0, min(mins * 60.0 + secs, 600.0))
    m_wait = re.search(r"try again in\s+(\d+(?:\.\d+)?)(ms|s)", msg, re.IGNORECASE)
    if not m_wait:
        return default_sec
    val = float(m_wait.group(1))
    sec = val / 1000.0 if m_wait.group(2).lower() == "ms" else val
    return max(0.5, min(sec + 0.4, 30.0))


async def _call_groq_chat(
    api_key: str,
    base_url: str,
    model_name: str,
    system_instruction: str,
    prompt_payload: str,
    temperature: float,
    use_json_format: bool = True,
) -> Dict[str, Any]:
    url = f"{base_url.rstrip('/')}/chat/completions"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    body: Dict[str, Any] = {
        "model": model_name,
        "messages": [
            {"role": "system", "content": system_instruction},
            {"role": "user", "content": prompt_payload},
        ],
        "temperature": temperature,
    }
    if "gpt-oss" in model_name:
        body["reasoning_effort"] = "low"
        body["max_completion_tokens"] = 2200
    elif "qwen3" in model_name:
        body["reasoning_effort"] = "none"
        body["max_completion_tokens"] = 900
    if use_json_format:
        body["response_format"] = {"type": "json_object"}
    async with httpx.AsyncClient(trust_env=False, timeout=45.0, verify=_CA_BUNDLE) as client:
        resp = await client.post(url, headers=headers, json=body)
        if resp.status_code >= 400:
            raise RuntimeError(f"Groq HTTP {resp.status_code}: {resp.text[:400]}")
        data = resp.json()
    content = data["choices"][0]["message"]["content"]
    return _parse_json_object(content)


async def _generate_with_groq(
    system_instruction: str,
    user_prompt: str,
    temperature: float,
    max_retries: int,
) -> Dict[str, Any]:
    settings = get_settings()
    candidates = _candidate_models(settings.groq_model, FALLBACK_GROQ_MODELS)
    last_error: Optional[Exception] = None

    for pass_idx in range(2):
        now = time.monotonic()
        ready = [m for m in candidates if _GROQ_COOLDOWN_UNTIL.get(m, 0.0) <= now]
        cooled = sorted([m for m in candidates if m not in ready], key=lambda m: _GROQ_COOLDOWN_UNTIL.get(m, 0.0))
        # On pass 0 try un-cooled models immediately; on pass 1 wait for the soonest cooldown (<= 22s)
        models_to_try = ready if (pass_idx == 0 and ready) else cooled[:2]

        for model_name in models_to_try:
            cooldown_left = _GROQ_COOLDOWN_UNTIL.get(model_name, 0.0) - time.monotonic()
            if cooldown_left > 0:
                if cooldown_left <= 22.0:
                    await asyncio.sleep(cooldown_left)
                else:
                    continue

            use_json_format = True
            for attempt in range(max_retries + 1):
                try:
                    prompt_payload = user_prompt
                    if attempt > 0 and last_error is not None:
                        prompt_payload = (
                            f"{user_prompt}\n\n"
                            "Return ONLY valid JSON matching the exact schema without markdown fences or reasoning text."
                        )
                    return await _call_groq_chat(
                        api_key=settings.groq_api_key,
                        base_url=settings.groq_base_url,
                        model_name=model_name,
                        system_instruction=system_instruction,
                        prompt_payload=prompt_payload,
                        temperature=temperature,
                        use_json_format=use_json_format,
                    )
                except Exception as exc:
                    last_error = exc
                    msg = str(exc)
                    logger.warning(
                        "Groq structured JSON failed (model=%s, attempt=%d): %s: %s",
                        model_name,
                        attempt + 1,
                        type(exc).__name__,
                        exc,
                    )
                    if "json_validate_failed" in msg.lower() and use_json_format:
                        use_json_format = False
                        continue
                    if "429" in msg and "OTPM" not in msg and "too large" not in msg.lower():
                        wait_sec = _parse_retry_after_seconds(msg)
                        _GROQ_COOLDOWN_UNTIL[model_name] = time.monotonic() + wait_sec
                        break
                    if _is_model_fallback_error(exc):
                        if "OTPM" in msg:
                            _GROQ_COOLDOWN_UNTIL[model_name] = time.monotonic() + 25.0
                        break

    raise RuntimeError(f"Groq failed to produce valid structured JSON after retries: {last_error}")


async def _generate_with_gemini(
    system_instruction: str,
    user_prompt: str,
    temperature: float,
    max_retries: int,
) -> Dict[str, Any]:
    settings = get_settings()
    client = _get_client()
    models_to_try = _candidate_models(settings.gemini_model, FALLBACK_GEMINI_MODELS)
    last_error: Optional[Exception] = None

    for model_name in models_to_try:
        for attempt in range(max_retries + 1):
            try:
                prompt_payload = user_prompt
                if attempt > 0 and last_error is not None:
                    prompt_payload = (
                        f"{user_prompt}\n\n"
                        f"IMPORTANT CORRECTION: Your previous response failed JSON validation with error: {last_error}. "
                        "Return ONLY valid JSON matching the exact schema without markdown fences."
                    )

                def _call_sync(target_model: str = model_name, payload: str = prompt_payload):
                    return client.models.generate_content(
                        model=target_model,
                        contents=payload,
                        config=types.GenerateContentConfig(
                            system_instruction=system_instruction,
                            temperature=temperature,
                            response_mime_type="application/json",
                        ),
                    )

                response = await asyncio.to_thread(_call_sync)
                return _parse_json_object(response.text or "")
            except GeminiUnavailableError:
                raise
            except Exception as exc:
                last_error = exc
                logger.warning(
                    "Gemini structured JSON failed (model=%s, attempt=%d): %s",
                    model_name,
                    attempt + 1,
                    exc,
                )
                if _is_model_fallback_error(exc):
                    msg = str(exc)
                    # If primary hits transient TPM rate-limit with short reset (<15s), wait once and retry same model
                    if attempt == 0 and "429" in msg and "OTPM" not in msg and "too large" not in msg.lower():
                        m_wait = re.search(r"try again in\s+(\d+(?:\.\d+)?)(ms|s)", msg, re.IGNORECASE)
                        if m_wait:
                            val = float(m_wait.group(1))
                            wait_sec = val / 1000.0 if m_wait.group(2).lower() == "ms" else val
                            if wait_sec <= 16.0:
                                await asyncio.sleep(min(wait_sec + 0.5, 16.5))
                                continue
                    break

    raise RuntimeError(f"Gemini failed to produce valid structured JSON after retries: {last_error}")


async def generate_structured_json(
    system_instruction: str,
    user_prompt: str,
    temperature: float = 0.15,
    max_retries: int = 2,
) -> Dict[str, Any]:
    """Generate strict JSON using Groq (primary) or Google Gemini (fallback)."""
    settings = get_settings()
    if not settings.is_ai_configured:
        raise GeminiUnavailableError(
            "No AI provider key is configured. Set GROQ_API_KEY or GEMINI_API_KEY (Groq / Google Gemini) in the backend environment to run live AI analysis."
        )

    if settings.is_groq_configured:
        try:
            return await _generate_with_groq(system_instruction, user_prompt, temperature, max_retries)
        except Exception as groq_exc:
            if settings.is_gemini_configured:
                logger.warning("Groq failed, falling back to Google Gemini: %s", groq_exc)
                return await _generate_with_gemini(system_instruction, user_prompt, temperature, max_retries)
            raise

    return await _generate_with_gemini(system_instruction, user_prompt, temperature, max_retries)


async def generate_chat_json(
    system_instruction: str,
    conversation_prompt: str,
    temperature: float = 0.3,
) -> Dict[str, Any]:
    """Call configured LLM provider for context-aware assistant replies with optional proposed actions."""
    return await generate_structured_json(
        system_instruction=system_instruction,
        user_prompt=conversation_prompt,
        temperature=temperature,
        max_retries=1,
    )


async def extract_text_from_image_bytes(
    data: bytes,
    mime_type: str = "image/png",
    context_hint: str = "",
) -> str:
    """Use Google Gemini Vision to transcribe text & project requirements from a photo or screenshot."""
    client = _get_client()
    settings = get_settings()
    prompt = (
        "Extract ALL visible text, handwritten/typed notes, bullet points, requirements, labels, "
        "deadlines, and annotations from this image verbatim.\n"
        "If this image is a UI wireframe/mockup or diagram with minimal prose, list each visible screen, "
        "button, form field, or workflow labeled clearly as `[UI Element]`.\n"
        "Do NOT invent hidden requirements or assumptions not visible in the image.\n"
        "Return clean plain text only."
    )
    if context_hint:
        prompt = f"{prompt}\nContext: {context_hint}"

    models_to_try = _candidate_models("", VISION_GEMINI_MODELS)
    if settings.gemini_model and settings.gemini_model not in models_to_try:
        models_to_try.append(settings.gemini_model)

    last_error: Optional[Exception] = None
    for model_name in models_to_try:
        try:
            def _call_vision(target_model: str = model_name):
                return client.models.generate_content(
                    model=target_model,
                    contents=[
                        types.Part.from_bytes(data=data, mime_type=mime_type),
                        prompt,
                    ],
                )

            response = await asyncio.to_thread(_call_vision)
            text = (response.text or "").strip()
            if text:
                return text
        except GeminiUnavailableError:
            raise
        except Exception as exc:
            last_error = exc
            logger.warning("Gemini Vision failed (model=%s): %s", model_name, exc)
            if not _is_model_fallback_error(exc):
                break

    raise RuntimeError(f"Vision OCR failed to read image: {last_error}")


async def extract_text_from_scanned_pdf(pages_png: List[bytes]) -> str:
    """Transcribe scanned/image-only PDF pages via Gemini Vision."""
    if not pages_png:
        return ""
    page_texts: List[str] = []
    for idx, png_bytes in enumerate(pages_png, start=1):
        txt = await extract_text_from_image_bytes(
            png_bytes,
            mime_type="image/png",
            context_hint=f"Scanned PDF Page {idx} of {len(pages_png)}",
        )
        if txt:
            page_texts.append(f"--- Page {idx} ---\n{txt}")
    return "\n\n".join(page_texts).strip()
