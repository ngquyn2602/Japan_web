"""E2E API server launcher: applies Alembic migrations, seeds dev data, and starts Uvicorn."""

from __future__ import annotations

from pathlib import Path

import uvicorn
from alembic import command
from alembic.config import Config

from app.core.config import assert_development_seed_allowed, get_settings
from app.scripts.seed import run_seed


def main() -> None:
    settings = get_settings()
    assert_development_seed_allowed(settings)

    api_dir = Path(__file__).resolve().parents[2]
    alembic_cfg = Config(str(api_dir / "alembic.ini"))
    alembic_cfg.set_main_option("script_location", str(api_dir / "alembic"))
    alembic_cfg.set_main_option("sqlalchemy.url", settings.database_url_sync)
    command.upgrade(alembic_cfg, "head")

    run_seed()
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000)


if __name__ == "__main__":
    main()
