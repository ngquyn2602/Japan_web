"""F17 Security & Privacy tests: OTP log redaction, cookie bypass, CSRF, cross-user isolation, export & delete."""

from __future__ import annotations

import io
import logging
from datetime import UTC, datetime, timedelta
from pathlib import Path
from unittest.mock import patch

import jwt as pyjwt
import pytest
from alembic import command
from alembic.config import Config
from app.core.config import Settings
from app.core.logging import JsonLogFormatter, scrub_log_fields
from app.db.models import User
from app.db.session import get_session_factory
from app.main import create_app
from app.middleware.rate_limit import rate_limiter
from app.scripts.seed import run_seed
from app.services.mailer_service import MailerService
from fastapi.testclient import TestClient
from sqlalchemy import select


def _login_user(client: TestClient, email: str) -> dict[str, str]:
    codes: list[str] = []

    def capture(_self: object, *, email: str, code: str) -> None:
        codes.append(code)

    rate_limiter.reset()
    with patch("app.services.mailer_service.MailerService.send_otp", new=capture):
        assert client.post("/api/v1/auth/send-otp", json={"email": email}).status_code == 200
        res = client.post(
            "/api/v1/auth/verify-otp",
            json={"email": email, "code": codes[-1]},
        )
        assert res.status_code == 200
        data = res.json()["data"]
        return {
            "access_token": data["accessToken"],
            "user_id": data["user"]["id"],
            "refresh_cookie": res.cookies.get("kotoba_api_session") or "",
        }


def test_otp_and_pii_never_appear_in_logs() -> None:
    settings = Settings(APP_ENV="test", EMAIL_PROVIDER="console")
    mailer = MailerService(settings)

    stream = io.StringIO()
    handler = logging.StreamHandler(stream)
    handler.setFormatter(JsonLogFormatter())
    mailer_logger = logging.getLogger("kotoba.mailer")
    prev_level = mailer_logger.level
    mailer_logger.setLevel(logging.INFO)
    mailer_logger.addHandler(handler)
    try:
        mailer.send_otp(email="learner@kotoba.vn", code="948271")
    finally:
        mailer_logger.removeHandler(handler)
        mailer_logger.setLevel(prev_level)

    rendered = stream.getvalue()
    assert "948271" not in rendered
    assert "learner@kotoba.vn" not in rendered
    assert "l***@kotoba.vn" in rendered

    scrubbed = scrub_log_fields(
        {"otp": "123456", "accessToken": "abc", "userEmail": "minh@example.com", "ok": True}
    )
    assert scrubbed["otp"] == "[REDACTED]"
    assert scrubbed["accessToken"] == "[REDACTED]"
    assert scrubbed["userEmail"] == "m***@example.com"
    assert scrubbed["ok"] is True


def test_revoked_or_expired_access_cookie_cannot_bypass_via_refresh_cookie(
    client: TestClient, test_settings: Settings
) -> None:
    creds = _login_user(client, "bypass@kotoba.vn")
    assert client.get("/api/v1/auth/me").status_code == 200

    # Simulate stale/expired access cookie sent alongside valid refresh cookie
    expired_jwt = pyjwt.encode(
        {
            "sub": creds["user_id"],
            "email": "bypass@kotoba.vn",
            "role": "learner",
            "sid": "stale-sid",
            "type": "access",
            "exp": int((datetime.now(UTC) - timedelta(minutes=5)).timestamp()),
        },
        test_settings.jwt_secret,
        algorithm="HS256",
    )
    client.cookies.clear()
    client.cookies.set("kotoba_api_access", expired_jwt)
    client.cookies.set(test_settings.session_cookie_name, creds["refresh_cookie"])
    assert client.get("/api/v1/auth/me").status_code == 401

    # Explicitly calling /refresh rotates cleanly
    client.cookies.clear()
    client.cookies.set(test_settings.session_cookie_name, creds["refresh_cookie"])
    refreshed = client.post("/api/v1/auth/refresh")
    assert refreshed.status_code == 200
    assert client.get("/api/v1/auth/me").status_code == 200


def test_csrf_and_cross_user_isolation(client: TestClient) -> None:
    user_a = _login_user(client, "alice@kotoba.vn")
    headers_a = {
        "Authorization": f"Bearer {user_a['access_token']}",
        "X-Kotoba-Client": "web-ssr",
    }

    # Clear client cookies so Bearer auth drives user identity cleanly
    client.cookies.clear()

    # User A creates notebook word & SRS card
    nb = client.post(
        "/api/v1/notebook",
        headers=headers_a,
        json={"word": "桜", "reading": "さくら", "meaning": "hoa anh đào", "level": "N5"},
    )
    assert nb.status_code == 200
    word_id = nb.json()["data"]["word"]["id"]

    card = client.post(
        "/api/v1/srs/cards",
        headers=headers_a,
        json={
            "cardKey": "vocab:sakura",
            "itemType": "vocab",
            "level": "N5",
            "prompt": "桜",
            "reading": "さくら",
            "meaning": "hoa anh đào",
        },
    )
    assert card.status_code == 200
    card_id = card.json()["data"]["id"]

    # CSRF guard rejects mutation missing X-Kotoba-Client or untrusted Origin
    with TestClient(client.app) as bare_client:
        csrf_missing = bare_client.post(
            "/api/v1/notebook",
            headers={"Authorization": f"Bearer {user_a['access_token']}"},
            json={"word": "犬", "reading": "いぬ", "meaning": "chó", "level": "N5"},
        )
        assert csrf_missing.status_code == 403

    bad_origin = client.post(
        "/api/v1/notebook",
        headers={
            "Authorization": f"Bearer {user_a['access_token']}",
            "Origin": "https://evil.example",
        },
        json={"word": "犬", "reading": "いぬ", "meaning": "chó", "level": "N5"},
    )
    assert bad_origin.status_code == 403

    # User B logs in and cannot read/modify/delete User A's records or access admin lists
    user_b = _login_user(client, "bob@kotoba.vn")
    client.cookies.clear()
    headers_b = {
        "Authorization": f"Bearer {user_b['access_token']}",
        "X-Kotoba-Client": "web-ssr",
    }

    assert (
        client.patch(
            f"/api/v1/notebook/{word_id}",
            headers=headers_b,
            json={"isKnown": True},
        ).status_code
        == 404
    )
    assert (
        client.delete(f"/api/v1/notebook/{word_id}", headers=headers_b).status_code == 404
    )
    assert (
        client.post(
            "/api/v1/srs/review",
            headers=headers_b,
            json={"cardId": card_id, "rating": "good"},
        ).status_code
        == 404
    )
    assert client.get("/api/v1/reports", headers=headers_b).status_code == 403

    # Anonymous user cannot access user endpoints
    assert client.get("/api/v1/profile").status_code == 401
    assert client.get("/api/v1/profile/export").status_code == 401


def test_data_export_and_account_deletion_cascade(
    client: TestClient, test_settings: Settings
) -> None:
    user_info = _login_user(client, "delete-me@kotoba.vn")
    assert (
        client.post(
            "/api/v1/notebook",
            json={"word": "風", "reading": "かぜ", "meaning": "gió", "level": "N5"},
        ).status_code
        == 200
    )
    assert (
        client.post(
            "/api/v1/reports",
            json={
                "targetType": "word",
                "targetId": "w-1",
                "reason": "Sai nghĩa tiếng Việt",
                "details": "Cần kiểm tra lại.",
            },
        ).status_code
        == 200
    )

    export_res = client.get("/api/v1/profile/export")
    assert export_res.status_code == 200
    exported = export_res.json()["data"]
    assert exported["user"]["email"] == "delete-me@kotoba.vn"
    assert len(exported["notebookWords"]) == 1
    assert exported["notebookWords"][0]["word"] == "風"

    del_res = client.delete("/api/v1/profile/account")
    assert del_res.status_code == 200
    assert del_res.json()["data"]["deleted"] is True

    # Token is now rejected immediately and DB user is removed
    assert client.get("/api/v1/auth/me").status_code == 401
    factory = get_session_factory(test_settings)
    with factory() as db:
        assert db.scalar(select(User).where(User.id == user_info["user_id"])) is None


def test_seed_startup_and_dev_otp_hint_only_allowed_in_development(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # 1. Startup fails closed when SEED_ON_STARTUP=true outside APP_ENV=development
    with pytest.raises(RuntimeError, match="APP_ENV=development"):
        create_app(Settings(APP_ENV="test", SEED_ON_STARTUP=True))

    with pytest.raises(RuntimeError, match="APP_ENV=development"):
        create_app(
            Settings(
                APP_ENV="production",
                SEED_ON_STARTUP=True,
                COOKIE_SECURE=True,
                JWT_SECRET="prod_jwt_secret_minimum_32_characters_long_unique",  # noqa: S106
                AUTH_SECRET="prod_auth_secret_minimum_32_characters_long_unique",  # noqa: S106
            )
        )

    # 2. seed.run_seed refuses test / staging / production even if invoked directly
    for forbidden_env in ("test", "staging", "production"):
        with pytest.raises(RuntimeError, match="APP_ENV=development"):
            run_seed(
                Settings(
                    APP_ENV=forbidden_env,
                    KOTOBA_DATABASE_URL=f"sqlite:///{(tmp_path / 'blocked.db').as_posix()}",
                    COOKIE_SECURE=forbidden_env == "production",
                    JWT_SECRET="prod_jwt_secret_minimum_32_characters_long_unique",  # noqa: S106
                    AUTH_SECRET="prod_auth_secret_minimum_32_characters_long_unique",  # noqa: S106
                )
            )

    # 3. Also refuses even if APP_ENV=development when ENV/NODE_ENV=production
    monkeypatch.setenv("NODE_ENV", "production")
    with pytest.raises(RuntimeError, match="APP_ENV=development"):
        run_seed(
            Settings(
                APP_ENV="development",
                KOTOBA_DATABASE_URL=f"sqlite:///{(tmp_path / 'env_conflict.db').as_posix()}",
            )
        )
    monkeypatch.delenv("NODE_ENV", raising=False)

    # 4. MailerService never writes dev_otp_hint.txt in test or staging
    with patch.object(Path, "write_text") as mock_write:
        MailerService(Settings(APP_ENV="test", EMAIL_PROVIDER="console")).send_otp(
            email="hint-test@kotoba.vn", code="111222"
        )
        MailerService(Settings(APP_ENV="staging", EMAIL_PROVIDER="console")).send_otp(
            email="hint-stage@kotoba.vn", code="333444"
        )
        mock_write.assert_not_called()

    # 5. Explicitly allowed when APP_ENV=development cleanly populates isolated DB
    dev_db = tmp_path / "dev_seed.db"
    dev_settings = Settings(
        APP_ENV="development",
        KOTOBA_DATABASE_URL=f"sqlite:///{dev_db.as_posix()}",
    )
    alembic_cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    alembic_cfg.set_main_option("sqlalchemy.url", dev_settings.database_url_sync)
    command.upgrade(alembic_cfg, "head")
    run_seed(dev_settings)
    with get_session_factory(dev_settings)() as db:
        emails = {u.email for u in db.scalars(select(User))}
        assert {"streak6@kotoba.vn", "streak29@kotoba.vn", "newcomer@kotoba.vn"} <= emails
