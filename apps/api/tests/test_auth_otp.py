"""Unit and integration tests for hardened OTP auth, hashing, rate limiting, and sessions."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from unittest.mock import patch

import pytest
from app.core.config import Settings
from app.core.security import hash_otp_code, verify_otp_hash
from app.db.models import OtpChallenge
from app.db.session import get_session_factory
from app.main import create_app
from app.middleware.rate_limit import rate_limiter
from fastapi.testclient import TestClient
from sqlalchemy import select


def test_otp_hashing_and_constant_time_verification() -> None:
    pepper = "test_pepper_secret"
    salt = "random_salt_value"
    digest = hash_otp_code("user@kotoba.vn", "482913", salt, pepper)
    assert digest != "482913"
    assert verify_otp_hash("user@kotoba.vn", "482913", salt, digest, pepper) is True
    assert verify_otp_hash("user@kotoba.vn", "000000", salt, digest, pepper) is False


def test_otp_flow_no_enumeration_single_use_and_logout(
    client: TestClient, test_settings: Settings
) -> None:
    captured_codes: list[str] = []

    def fake_send_otp(_self: object, *, email: str, code: str) -> None:
        captured_codes.append(code)

    with patch("app.services.mailer_service.MailerService.send_otp", new=fake_send_otp):
        # First send for brand-new email
        resp1 = client.post("/api/v1/auth/send-otp", json={"email": "HocVien@Kotoba.vn"})
        assert resp1.status_code == 200
        assert resp1.json()["ok"] is True
        assert len(captured_codes) == 1
        code1 = captured_codes[0]

        # Raw OTP must never be stored in the database
        factory = get_session_factory(test_settings)
        with factory() as db:
            row = db.scalar(select(OtpChallenge).where(OtpChallenge.email == "hocvien@kotoba.vn"))
            assert row is not None
            assert row.code_hash != code1

        # Verify succeeds, sets httpOnly cookies, returns isNew=True
        verify = client.post(
            "/api/v1/auth/verify-otp",
            json={"email": "hocvien@kotoba.vn", "code": code1},
        )
        assert verify.status_code == 200
        payload = verify.json()["data"]
        assert payload["isNew"] is True
        assert payload["user"]["email"] == "hocvien@kotoba.vn"
        assert "kotoba_api_access" in verify.cookies
        assert test_settings.session_cookie_name in verify.cookies

        # Replay of single-use OTP must fail
        replay = client.post(
            "/api/v1/auth/verify-otp",
            json={"email": "hocvien@kotoba.vn", "code": code1},
        )
        assert replay.status_code == 400
        assert replay.json()["ok"] is False

        # Authenticated /me works
        me_resp = client.get("/api/v1/auth/me")
        assert me_resp.status_code == 200
        assert me_resp.json()["data"]["email"] == "hocvien@kotoba.vn"

        # Refresh rotates session
        refresh_resp = client.post("/api/v1/auth/refresh")
        assert refresh_resp.status_code == 200
        assert refresh_resp.json()["data"]["accessToken"]

        # Logout revokes session & clears cookies
        logout_resp = client.post("/api/v1/auth/logout")
        assert logout_resp.status_code == 200
        assert client.get("/api/v1/auth/me").status_code == 401

        # No user enumeration: existing vs non-existing email returns identical response
        rate_limiter.reset()
        existing_send = client.post("/api/v1/auth/send-otp", json={"email": "hocvien@kotoba.vn"})
        new_send = client.post("/api/v1/auth/send-otp", json={"email": "another@kotoba.vn"})
        assert existing_send.status_code == new_send.status_code == 200
        assert existing_send.json()["data"] == new_send.json()["data"]


def test_otp_expiry_attempt_limit_and_rate_limit(
    client: TestClient, test_settings: Settings
) -> None:
    captured_codes: list[str] = []

    def fake_send_otp(_self: object, *, email: str, code: str) -> None:
        captured_codes.append(code)

    with patch("app.services.mailer_service.MailerService.send_otp", new=fake_send_otp):
        r1 = client.post("/api/v1/auth/send-otp", json={"email": "sec@kotoba.vn"})
        assert r1.status_code == 200

        # Immediate resend triggers 45s cooldown rate limit
        r2 = client.post("/api/v1/auth/send-otp", json={"email": "sec@kotoba.vn"})
        assert r2.status_code == 429
        assert r2.json()["error"]["code"] == "RATE_LIMITED"

        # Wrong attempts lock out after 5 tries
        wrong = "000000" if captured_codes[0] != "000000" else "111111"
        for idx in range(5):
            attempt = client.post(
                "/api/v1/auth/verify-otp",
                json={"email": "sec@kotoba.vn", "code": wrong},
            )
            expected_status = 429 if idx == 4 else 400
            assert attempt.status_code == expected_status

        # Expired code rejected
        rate_limiter.reset()
        assert client.post("/api/v1/auth/send-otp", json={"email": "exp@kotoba.vn"}).status_code == 200
        factory = get_session_factory(test_settings)
        with factory() as db:
            challenge = db.scalar(
                select(OtpChallenge).where(
                    OtpChallenge.email == "exp@kotoba.vn",
                    OtpChallenge.consumed_at.is_(None),
                )
            )
            assert challenge is not None
            challenge.expires_at = datetime.now(UTC) - timedelta(seconds=10)
            db.commit()

        exp_resp = client.post(
            "/api/v1/auth/verify-otp",
            json={"email": "exp@kotoba.vn", "code": captured_codes[-1]},
        )
        assert exp_resp.status_code == 400
        assert exp_resp.json()["error"]["code"] == "OTP_EXPIRED"


def test_production_boot_guards_and_demo_otp_scope(
    client: TestClient, test_settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    # 1. Fail closed in production when DEMO_OTP_CODE is set
    with pytest.raises(RuntimeError, match="DEMO_OTP_CODE"):
        create_app(
            Settings(
                APP_ENV="production",
                DEMO_OTP_CODE="123456",
                COOKIE_SECURE=True,
                JWT_SECRET="prod_jwt_secret_minimum_32_characters_long_unique",  # noqa: S106
                AUTH_SECRET="prod_auth_secret_minimum_32_characters_long_unique",  # noqa: S106
            )
        )

    # 2. Fail closed in production (via NODE_ENV/ENV) when COOKIE_SECURE is false
    monkeypatch.setenv("ENV", "production")
    with pytest.raises(RuntimeError, match="COOKIE_SECURE"):
        create_app(
            Settings(
                APP_ENV="development",
                DEMO_OTP_CODE="",
                COOKIE_SECURE=False,
                JWT_SECRET="prod_jwt_secret_minimum_32_characters_long_unique",  # noqa: S106
                AUTH_SECRET="prod_auth_secret_minimum_32_characters_long_unique",  # noqa: S106
            )
        )

    # 3. Fail closed in production with placeholder secrets
    with pytest.raises(RuntimeError, match="JWT_SECRET"):
        create_app(
            Settings(
                APP_ENV="production",
                DEMO_OTP_CODE="",
                COOKIE_SECURE=True,
                JWT_SECRET="local_dev_jwt_secret_min_32_chars_change_me",  # noqa: S106
                AUTH_SECRET="prod_auth_secret_minimum_32_characters_long_unique",  # noqa: S106
            )
        )
    monkeypatch.delenv("ENV", raising=False)

    # 4. In non-prod dev mode, DEMO_OTP_CODE works ONLY for demo@kotoba.vn, never arbitrary emails
    test_settings.demo_otp_code = "654321"
    with patch("app.services.mailer_service.MailerService.send_otp"):
        rate_limiter.reset()
        assert client.post("/api/v1/auth/send-otp", json={"email": "other@kotoba.vn"}).status_code == 200
        other_res = client.post(
            "/api/v1/auth/verify-otp",
            json={"email": "other@kotoba.vn", "code": "654321"},
        )
        assert other_res.status_code == 400

        rate_limiter.reset()
        assert client.post("/api/v1/auth/send-otp", json={"email": "demo@kotoba.vn"}).status_code == 200
        demo_res = client.post(
            "/api/v1/auth/verify-otp",
            json={"email": "demo@kotoba.vn", "code": "654321"},
        )
        assert demo_res.status_code == 200
        assert demo_res.json()["data"]["isNew"] is False
