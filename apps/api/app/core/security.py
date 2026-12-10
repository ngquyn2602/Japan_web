"""Cryptographic primitives for OTP hashing, constant-time checks, and JWT sessions."""

from __future__ import annotations

import hashlib
import hmac
import secrets
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt

from app.core.config import Settings


def normalize_email(raw: str) -> str:
    return raw.strip().lower()


def generate_otp_code() -> str:
    """Generate a CSPRNG 6-digit numeric OTP code."""
    return f"{secrets.randbelow(1_000_000):06d}"


def generate_random_token() -> str:
    """Generate a URL-safe 256-bit random token."""
    return secrets.token_urlsafe(32)


def hash_otp_code(email: str, code: str, salt: str, pepper: str) -> str:
    """Compute keyed HMAC-SHA256 hash of an OTP challenge."""
    msg = f"{email}:{salt}:{code}".encode()
    return hmac.new(pepper.encode(), msg, hashlib.sha256).hexdigest()


def verify_otp_hash(
    email: str,
    code: str,
    salt: str,
    expected_hash: str,
    pepper: str,
) -> bool:
    """Compare OTP hashes in constant time."""
    actual = hash_otp_code(email, code, salt, pepper)
    return hmac.compare_digest(actual, expected_hash)


def hash_token(token: str) -> str:
    """Hash opaque refresh/session tokens with SHA-256 before persistence."""
    return hashlib.sha256(token.encode()).hexdigest()


def create_access_token(
    *,
    user_id: str,
    email: str,
    role: str,
    session_id: str,
    settings: Settings,
) -> str:
    now = datetime.now(UTC)
    payload: dict[str, Any] = {
        "sub": user_id,
        "email": email,
        "role": role,
        "sid": session_id,
        "type": "access",
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=settings.access_token_ttl_minutes)).timestamp()),
    }
    encoded = jwt.encode(payload, settings.jwt_secret, algorithm="HS256")
    return encoded.decode("utf-8") if isinstance(encoded, bytes) else encoded


def decode_access_token(token: str, settings: Settings) -> dict[str, Any] | None:
    try:
        decoded = jwt.decode(token, settings.jwt_secret, algorithms=["HS256"])
        if decoded.get("type") != "access" or not decoded.get("sub"):
            return None
        return decoded
    except jwt.PyJWTError:
        return None
