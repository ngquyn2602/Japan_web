"""Pytest fixtures providing isolated per-test SQLite DB + Alembic schema + FastAPI client."""

from __future__ import annotations

import os
from collections.abc import Generator
from pathlib import Path
from urllib.parse import urlparse

import pytest
from alembic import command
from alembic.config import Config
from app.core.config import Settings, get_settings
from app.db.session import get_db, get_engine_for_url, get_session_factory
from app.main import create_app
from app.middleware.rate_limit import rate_limiter
from fastapi.testclient import TestClient
from sqlalchemy import text


def _resolve_test_db_url(tmp_path: Path) -> tuple[str, bool]:
    pg_url = os.environ.get("KOTOBA_TEST_POSTGRES_URL", "").strip()
    if pg_url:
        parsed = urlparse(pg_url)
        if parsed.hostname not in {"localhost", "127.0.0.1"}:
            raise RuntimeError(
                "Refusing to run destructive test schema reset on non-local PostgreSQL host."
            )
        return pg_url, True
    db_file = tmp_path / "test_kotoba.db"
    return f"sqlite:///{db_file.as_posix()}", False


@pytest.fixture()
def test_settings(tmp_path: Path) -> Settings:
    db_url, _ = _resolve_test_db_url(tmp_path)
    return Settings(
        APP_ENV="test",
        LOG_LEVEL="WARNING",
        KOTOBA_DATABASE_URL=db_url,
        JWT_SECRET="test_jwt_secret_key_min_32_characters_long",  # noqa: S106
        AUTH_SECRET="test_otp_pepper_min_32_characters_long",  # noqa: S106
        REDIS_URL="",
        EMAIL_PROVIDER="console",
        COOKIE_SECURE=False,
        DEMO_OTP_CODE="",
    )


@pytest.fixture()
def client(test_settings: Settings) -> Generator[TestClient, None, None]:
    rate_limiter.reset()

    if test_settings.database_url_sync.startswith("postgresql"):
        engine = get_engine_for_url(test_settings.database_url_sync)
        with engine.begin() as conn:
            conn.execute(text("DROP SCHEMA IF EXISTS public CASCADE"))
            conn.execute(text("CREATE SCHEMA public"))
        engine.dispose()
        get_engine_for_url.cache_clear()

    alembic_cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    alembic_cfg.set_main_option("sqlalchemy.url", test_settings.database_url_sync)
    command.upgrade(alembic_cfg, "head")

    app = create_app(test_settings)
    session_factory = get_session_factory(test_settings)

    def override_settings() -> Settings:
        return test_settings

    def override_db() -> Generator:
        db = session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_settings] = override_settings
    app.dependency_overrides[get_db] = override_db

    with TestClient(app) as test_client:
        test_client.headers.update(
            {
                "X-Kotoba-Client": "web",
                "Origin": "http://localhost:3001",
            }
        )
        yield test_client

    get_engine_for_url.cache_clear()
    rate_limiter.reset()
