"""Structured JSON logging with per-request correlation IDs and PII/OTP scrubbing."""

from __future__ import annotations

import json
import logging
from contextvars import ContextVar
from datetime import UTC, datetime
from typing import Any

request_id_ctx: ContextVar[str] = ContextVar("request_id", default="system")

SENSITIVE_KEY_TOKENS = (
    "otp",
    "token",
    "secret",
    "password",
    "passwd",
    "authorization",
    "cookie",
    "api_key",
    "apikey",
)


def mask_email(value: str) -> str:
    if "@" not in value:
        return value
    local, domain = value.split("@", 1)
    prefix = local[:1] if local else "*"
    return f"{prefix}***@{domain}"


def scrub_log_fields(fields: dict[str, Any]) -> dict[str, Any]:
    """Redact credentials/OTP values and mask email PII before emitting JSON logs."""
    cleaned: dict[str, Any] = {}
    for key, val in fields.items():
        lowered = key.lower()
        if any(tok in lowered for tok in SENSITIVE_KEY_TOKENS):
            cleaned[key] = "[REDACTED]"
        elif "email" in lowered and isinstance(val, str):
            cleaned[key] = mask_email(val)
        elif isinstance(val, dict):
            cleaned[key] = scrub_log_fields(val)
        else:
            cleaned[key] = val
    return cleaned


class JsonLogFormatter(logging.Formatter):
    """Format log records as single-line JSON for structured observability."""

    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, Any] = {
            "timestamp": datetime.now(UTC).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "requestId": request_id_ctx.get(),
            "message": record.getMessage(),
        }
        extra = getattr(record, "extra_fields", None)
        if isinstance(extra, dict):
            payload.update(scrub_log_fields(extra))
        if record.exc_info:
            payload["exception"] = self.formatException(record.exc_info)
        return json.dumps(payload, ensure_ascii=False)


def configure_logging(level: str = "INFO") -> None:
    """Configure root and application loggers once."""
    root = logging.getLogger("kotoba")
    root.setLevel(getattr(logging, level.upper(), logging.INFO))
    if not root.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(JsonLogFormatter())
        root.addHandler(handler)
    root.propagate = False


def get_logger(name: str) -> logging.Logger:
    """Return a child logger under the kotoba namespace."""
    return logging.getLogger(f"kotoba.{name}")
