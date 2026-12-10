"""Authentication request and response validators."""

from __future__ import annotations

import re
from datetime import datetime

from pydantic import Field, field_validator

from app.core.security import normalize_email
from app.schemas.common import ApiModel

EMAIL_PATTERN = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")


class SendOtpRequest(ApiModel):
    email: str = Field(min_length=3, max_length=254)

    @field_validator("email")
    @classmethod
    def validate_email_format(cls, value: str) -> str:
        cleaned = normalize_email(value)
        if ".." in cleaned or not EMAIL_PATTERN.match(cleaned):
            raise ValueError(
                "Email chưa đúng định dạng. Vui lòng nhập đúng dạng ten@domain.com."
            )
        return cleaned


class VerifyOtpRequest(ApiModel):
    email: str = Field(min_length=3, max_length=254)
    code: str = Field(min_length=6, max_length=6)

    @field_validator("email")
    @classmethod
    def validate_email_format(cls, value: str) -> str:
        cleaned = normalize_email(value)
        if ".." in cleaned or not EMAIL_PATTERN.match(cleaned):
            raise ValueError("Email chưa đúng định dạng.")
        return cleaned

    @field_validator("code")
    @classmethod
    def validate_otp_digits(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned.isdigit() or len(cleaned) != 6:
            raise ValueError("Mã OTP phải gồm đúng 6 chữ số.")
        return cleaned


class SendOtpPayload(ApiModel):
    sent: bool
    message: str


class LogoutPayload(ApiModel):
    logged_out: bool


class UserPublic(ApiModel):
    id: str
    email: str
    role: str
    display_name: str | None = None
    onboarding_completed: bool
    created_at: datetime
    updated_at: datetime


class AuthSessionPayload(ApiModel):
    is_new: bool
    access_token: str
    token_type: str = "bearer"  # noqa: S105
    user: UserPublic
