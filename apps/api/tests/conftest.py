"""Pytest fixtures providing isolated per-test SQLite DB + Alembic schema + FastAPI client."""

from __future__ import annotations

from collections.abc import Generator
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from app.core.config import Settings, get_settings
from app.db.session import get_db, get_engine_for_url, get_session_factory
from app.main import create_app
from app.middleware.rate_limit import rate_limiter
from fastapi.testclient import TestClient


@pytest.fixture()
def test_settings(tmp_path: Path) -> Settings:
    db_file = tmp_path / "test_kotoba.db"
    return Settings(
        APP_ENV="test",
        LOG_LEVEL="WARNING",
        KOTOBA_DATABASE_URL=f"sqlite:///{db_file.as_posix()}",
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
