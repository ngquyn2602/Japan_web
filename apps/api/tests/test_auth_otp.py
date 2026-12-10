"""Unit and integration tests for hardened OTP auth, hashing, rate limiting, and sessions."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any
from unittest.mock import patch

import jwt as pyjwt
import pytest
from app.core.config import Settings
from app.core.errors import RateLimitError
from app.core.security import hash_otp_code, verify_otp_hash
from app.db.models import OtpChallenge, RateLimitEvent
from app.db.session import get_session_factory
from app.main import create_app
from app.middleware.rate_limit import (
    DatabaseRateLimiter,
    RedisRateLimiter,
    rate_limiter,
)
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


def test_logout_invalidates_access_token_via_sid_and_refresh_recovers_expired_access(
    client: TestClient, test_settings: Settings
) -> None:
    captured: list[str] = []

    def fake_send(_self: object, *, email: str, code: str) -> None:
        captured.append(code)

    with patch("app.services.mailer_service.MailerService.send_otp", new=fake_send):
        assert client.post("/api/v1/auth/send-otp", json={"email": "sid-check@kotoba.vn"}).status_code == 200
        login_res = client.post(
            "/api/v1/auth/verify-otp",
            json={"email": "sid-check@kotoba.vn", "code": captured[-1]},
        )
        assert login_res.status_code == 200
        old_access = login_res.json()["data"]["accessToken"]
        old_refresh = login_res.cookies.get(test_settings.session_cookie_name)
        assert old_refresh

        # Old access token works before logout
        assert (
            client.get(
                "/api/v1/auth/me",
                headers={"Authorization": f"Bearer {old_access}"},
            ).status_code
            == 200
        )

        # Simulate expired access token + valid refresh token
        expired_jwt = pyjwt.encode(
            {
                "sub": login_res.json()["data"]["user"]["id"],
                "email": "sid-check@kotoba.vn",
                "role": "learner",
                "sid": "expired",
                "type": "access",
                "exp": int((datetime.now(UTC) - timedelta(minutes=5)).timestamp()),
            },
            test_settings.jwt_secret,
            algorithm="HS256",
        )
        client.cookies.set("kotoba_api_access", expired_jwt)
        refresh_res = client.post("/api/v1/auth/refresh")
        assert refresh_res.status_code == 200
        new_access = refresh_res.json()["data"]["accessToken"]
        assert new_access != old_access

        # Old access token (issued before refresh rotation) is also invalid because its sid was revoked
        assert (
            client.get(
                "/api/v1/auth/me",
                headers={"Authorization": f"Bearer {old_access}"},
            ).status_code
            == 401
        )
        # New access token works
        assert (
            client.get(
                "/api/v1/auth/me",
                headers={"Authorization": f"Bearer {new_access}"},
            ).status_code
            == 200
        )

        # Logout revokes session AND immediately rejects the active access token
        assert client.post("/api/v1/auth/logout").status_code == 200
        assert (
            client.get(
                "/api/v1/auth/me",
                headers={"Authorization": f"Bearer {new_access}"},
            ).status_code
            == 401
        )


def test_persistent_db_and_redis_rate_limiters_plus_cleanup(
    client: TestClient, test_settings: Settings
) -> None:
    factory = get_session_factory(test_settings)
    with factory() as db:
        limiter = DatabaseRateLimiter(db, retention_seconds=3600)
        limiter.check("bucket:test", limit=2, window_seconds=900, error_message="Quá giới hạn.")
        limiter.check("bucket:test", limit=2, window_seconds=900, error_message="Quá giới hạn.")
        db.commit()

        # New DatabaseRateLimiter instance sees prior persisted events
        limiter_reloaded = DatabaseRateLimiter(db, retention_seconds=3600)
        with pytest.raises(RateLimitError):
            limiter_reloaded.check(
                "bucket:test", limit=2, window_seconds=900, error_message="Quá giới hạn."
            )

        # Insert stale event > retention window and assert cleanup removes only old rows
        stale_row = RateLimitEvent(
            id="stale-evt-1",
            bucket_key="bucket:old",
            created_at=datetime.now(UTC) - timedelta(hours=4),
        )
        db.add(stale_row)
        db.commit()
        deleted = limiter_reloaded.cleanup_old()
        db.commit()
        assert deleted == 1
        assert db.get(RateLimitEvent, "stale-evt-1") is None

    # RedisRateLimiter works behind the same interface
    class _FakeRedisPipe:
        def __init__(self, store: dict[str, list[tuple[str, float]]]) -> None:
            self._store = store
            self._ops: list[Any] = []

        def zremrangebyscore(self, key: str, _min: Any, cutoff: float) -> None:
            self._ops.append(("prune", key, cutoff))

        def zcard(self, key: str) -> None:
            self._ops.append(("card", key))

        def zrange(self, key: str, start: int, end: int, withscores: bool = False) -> None:
            self._ops.append(("range", key, start, end, withscores))

        def zadd(self, key: str, mapping: dict[str, float]) -> None:
            self._ops.append(("add", key, mapping))

        def expire(self, _key: str, _ttl: int) -> None:
            self._ops.append(("expire",))

        def execute(self) -> list[Any]:
            out: list[Any] = []
            for op in self._ops:
                kind = op[0]
                if kind == "prune":
                    entries = self._store.get(op[1], [])
                    self._store[op[1]] = [e for e in entries if e[1] > op[2]]
                    out.append(0)
                elif kind == "card":
                    out.append(len(self._store.get(op[1], [])))
                elif kind == "range":
                    entries = self._store.get(op[1], [])
                    out.append(entries[:1] if entries else [])
                elif kind == "add":
                    entries = self._store.setdefault(op[1], [])
                    for member, score in op[2].items():
                        entries.append((member, score))
                    out.append(1)
                elif kind == "expire":
                    out.append(True)
            self._ops.clear()
            return out

    class _FakeRedisClient:
        def __init__(self) -> None:
            self.store: dict[str, list[tuple[str, float]]] = {}

        def pipeline(self) -> _FakeRedisPipe:
            return _FakeRedisPipe(self.store)

        def zrange(self, key: str, start: int, end: int, withscores: bool = False) -> list[Any]:
            entries = self.store.get(key, [])
            if start == -1 and end == -1:
                return entries[-1:] if entries else []
            return entries

    redis_limiter = RedisRateLimiter(_FakeRedisClient())
    redis_limiter.check("r:1", limit=1, window_seconds=60, error_message="Limit")
    with pytest.raises(RateLimitError):
        redis_limiter.check("r:1", limit=1, window_seconds=60, error_message="Limit")


def test_trusted_proxy_ip_forwarding_csrf_and_admin_roles(
    client: TestClient, test_settings: Settings
) -> None:
    app = client.app
    # 1. Missing X-Kotoba-Client rejected with 403
    raw_client = TestClient(app)
    no_hdr = raw_client.post("/api/v1/auth/send-otp", json={"email": "csrf@kotoba.vn"})
    assert no_hdr.status_code == 403
    assert no_hdr.json()["error"]["code"] == "CSRF_FAILED"

    # 2. Bad Origin rejected with 403
    bad_origin = raw_client.post(
        "/api/v1/auth/send-otp",
        json={"email": "csrf@kotoba.vn"},
        headers={"X-Kotoba-Client": "web", "Origin": "https://evil.example"},
    )
    assert bad_origin.status_code == 403
    assert bad_origin.json()["error"]["code"] == "CSRF_FAILED"

    # 3. Trusted proxy client (web-ssr from trusted peer) permitted without Origin
    ssr_client = TestClient(app, client=("127.0.0.1", 50000))
    with patch("app.services.mailer_service.MailerService.send_otp"):
        rate_limiter.reset()
        ssr_ok = ssr_client.post(
            "/api/v1/auth/send-otp",
            json={"email": "ssr-ok@kotoba.vn"},
            headers={"X-Kotoba-Client": "web-ssr"},
        )
        assert ssr_ok.status_code == 200

        # Per-IP OTP limits count separately per X-Forwarded-For IP when called from trusted proxy
        test_settings.otp_ip_limit_15m = 1
        test_settings.otp_resend_cooldown_seconds = 0
        rate_limiter.reset()
        ip_a = ssr_client.post(
            "/api/v1/auth/send-otp",
            json={"email": "user-a@kotoba.vn"},
            headers={"X-Kotoba-Client": "web-ssr", "X-Forwarded-For": "203.0.113.10"},
        )
        ip_b = ssr_client.post(
            "/api/v1/auth/send-otp",
            json={"email": "user-b@kotoba.vn"},
            headers={"X-Kotoba-Client": "web-ssr", "X-Forwarded-For": "203.0.113.11"},
        )
        ip_a_again = ssr_client.post(
            "/api/v1/auth/send-otp",
            json={"email": "user-c@kotoba.vn"},
            headers={"X-Kotoba-Client": "web-ssr", "X-Forwarded-For": "203.0.113.10"},
        )
        assert ip_a.status_code == 200
        assert ip_b.status_code == 200
        assert ip_a_again.status_code == 429

        # 4. Untrusted peer cannot spoof X-Forwarded-For or web-ssr
        untrusted_client = TestClient(app, client=("198.51.100.77", 50000))
        spoof_ssr = untrusted_client.post(
            "/api/v1/auth/send-otp",
            json={"email": "spoof@kotoba.vn"},
            headers={"X-Kotoba-Client": "web-ssr"},
        )
        assert spoof_ssr.status_code == 403

        rate_limiter.reset()
        test_settings.otp_ip_limit_15m = 1
        first_untrusted = untrusted_client.post(
            "/api/v1/auth/send-otp",
            json={"email": "u1@kotoba.vn"},
            headers={
                "X-Kotoba-Client": "web",
                "Origin": "http://localhost:3001",
                "X-Forwarded-For": "1.1.1.1",
            },
        )
        second_untrusted_spoofed = untrusted_client.post(
            "/api/v1/auth/send-otp",
            json={"email": "u2@kotoba.vn"},
            headers={
                "X-Kotoba-Client": "web",
                "Origin": "http://localhost:3001",
                "X-Forwarded-For": "2.2.2.2",
            },
        )
        assert first_untrusted.status_code == 200
        assert second_untrusted_spoofed.status_code == 429

    # 5. ADMIN_EMAILS elevates admin role & learner gets 403 on admin endpoint while anon gets 401
    assert raw_client.get("/api/v1/curriculum/review-queue").status_code == 401
    test_settings.otp_ip_limit_15m = 10
    captured: list[str] = []

    def fake_send(_self: object, *, email: str, code: str) -> None:
        captured.append(code)

    with patch("app.services.mailer_service.MailerService.send_otp", new=fake_send):
        rate_limiter.reset()
        assert client.post("/api/v1/auth/send-otp", json={"email": "learner@kotoba.vn"}).status_code == 200
        assert client.post("/api/v1/auth/verify-otp", json={"email": "learner@kotoba.vn", "code": captured[-1]}).status_code == 200
        assert client.get("/api/v1/curriculum/review-queue").status_code == 403

        rate_limiter.reset()
        assert client.post("/api/v1/auth/send-otp", json={"email": "admin@kotoba.vn"}).status_code == 200
        admin_verify = client.post("/api/v1/auth/verify-otp", json={"email": "admin@kotoba.vn", "code": captured[-1]})
        assert admin_verify.status_code == 200
        assert admin_verify.json()["data"]["user"]["role"] == "admin"
        assert client.get("/api/v1/curriculum/review-queue").status_code == 200
