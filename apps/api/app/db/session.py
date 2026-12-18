"""SQLAlchemy engine and session factory supporting PostgreSQL and SQLite."""

from __future__ import annotations

from collections.abc import Generator
from functools import lru_cache
from pathlib import Path
from typing import Any

from sqlalchemy import Engine, create_engine, event
from sqlalchemy.orm import Session, sessionmaker

import app.db.course_models
import app.db.curriculum_models
import app.db.f1_models
import app.db.f2_models
import app.db.f3_models
import app.db.learning_models
import app.db.models  # noqa: F401
from app.core.config import Settings, get_settings


def build_engine(database_url: str) -> Engine:
    """Create a SQLAlchemy engine with appropriate dialect settings."""
    connect_args: dict[str, Any] = {}
    if database_url.startswith("sqlite:///"):
        db_file = database_url.removeprefix("sqlite:///")
        if db_file and db_file != ":memory:":
            Path(db_file).parent.mkdir(parents=True, exist_ok=True)
        connect_args["check_same_thread"] = False
    elif database_url.startswith("postgresql"):
        connect_args["connect_timeout"] = 3

    engine = create_engine(
        database_url,
        pool_pre_ping=True,
        connect_args=connect_args,
    )

    if database_url.startswith("sqlite"):
        @event.listens_for(engine, "connect")
        def _set_sqlite_pragma(dbapi_conn: Any, _record: Any) -> None:
            cursor = dbapi_conn.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

    return engine


@lru_cache(maxsize=4)
def get_engine_for_url(database_url: str) -> Engine:
    return build_engine(database_url)


def get_session_factory(settings: Settings | None = None) -> sessionmaker[Session]:
    cfg = settings or get_settings()
    engine = get_engine_for_url(cfg.database_url_sync)
    return sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a scoped database session."""
    factory = get_session_factory()
    db = factory()
    try:
        yield db
    finally:
        db.close()
