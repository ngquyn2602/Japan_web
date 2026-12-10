"""Persistent rate limiter backed by PostgreSQL/SQLAlchemy (default) or Redis."""

from __future__ import annotations

import logging
import time
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any, Protocol

from fastapi import Request
from sqlalchemy import Engine, delete, func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings
from app.core.errors import RateLimitError
from app.db.models import RateLimitEvent

logger = logging.getLogger("kotoba.rate_limit")

DEFAULT_RETENTION_SECONDS = 86_400  # 24h cleanup policy for old rate_limit_events rows


def _as_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=UTC) if dt.tzinfo is None else dt.astimezone(UTC)


def resolve_client_ip(request: Request, settings: Settings | None = None) -> str:
    """Resolve client IP, trusting X-Forwarded-For only from configured proxy peers."""
    peer_ip = request.client.host if request.client and request.client.host else ""
    trusted = settings.trusted_proxy_ips if settings is not None else {"127.0.0.1", "::1"}

    if peer_ip in trusted:
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded:
            first = forwarded.split(",")[0].strip()
            if first:
                return first
        real_ip = request.headers.get("x-real-ip", "").strip()
        if real_ip:
            return real_ip

    return peer_ip or "127.0.0.1"


def get_client_ip(request: Request) -> str:
    """Compatibility helper defaulting to loopback trusted proxy set."""
    return resolve_client_ip(request, None)


class RateLimiterBackend(Protocol):
    """Unified rate limiter interface implemented by PostgreSQL DB and Redis backends."""

    def check(
        self,
        key: str,
        *,
        limit: int,
        window_seconds: int,
        error_message: str,
    ) -> None: ...

    def check_cooldown(
        self,
        key: str,
        *,
        cooldown_seconds: int,
        error_message: str,
    ) -> None: ...

    def record(self, key: str) -> None: ...


class DatabaseRateLimiter:
    """SQLAlchemy-backed sliding-window limiter querying rate_limit_events."""

    def __init__(
        self,
        db: Session,
        *,
        retention_seconds: int = DEFAULT_RETENTION_SECONDS,
    ) -> None:
        self.db = db
        self.retention_seconds = retention_seconds

    def cleanup_old(self, *, now: datetime | None = None) -> int:
        ref = now or datetime.now(UTC)
        cutoff = ref - timedelta(seconds=self.retention_seconds)
        result = self.db.execute(
            delete(RateLimitEvent).where(RateLimitEvent.created_at < cutoff)
        )
        return int(getattr(result, "rowcount", 0) or 0)

    def check(
        self,
        key: str,
        *,
        limit: int,
        window_seconds: int,
        error_message: str,
    ) -> None:
        now = datetime.now(UTC)
        window_start = now - timedelta(seconds=window_seconds)
        self.cleanup_old(now=now)

        rows = list(
            self.db.scalars(
                select(RateLimitEvent.created_at)
                .where(
                    RateLimitEvent.bucket_key == key,
                    RateLimitEvent.created_at > window_start,
                )
                .order_by(RateLimitEvent.created_at.asc())
            )
        )
        if len(rows) >= limit:
            oldest = _as_utc(rows[0])
            retry_after = max(1, int((oldest + timedelta(seconds=window_seconds) - now).total_seconds()) + 1)
            raise RateLimitError(error_message, retry_after_seconds=retry_after)

        self.db.add(
            RateLimitEvent(
                id=str(uuid.uuid4()),
                bucket_key=key,
                created_at=now,
            )
        )
        self.db.flush()

    def check_cooldown(
        self,
        key: str,
        *,
        cooldown_seconds: int,
        error_message: str,
    ) -> None:
        now = datetime.now(UTC)
        latest = self.db.scalar(
            select(func.max(RateLimitEvent.created_at)).where(
                RateLimitEvent.bucket_key == key
            )
        )
        if latest is not None:
            elapsed = (now - _as_utc(latest)).total_seconds()
            if elapsed < cooldown_seconds:
                wait = max(1, int(cooldown_seconds - elapsed) + 1)
                raise RateLimitError(
                    error_message.format(seconds=wait),
                    retry_after_seconds=wait,
                )

    def record(self, key: str) -> None:
        self.db.add(
            RateLimitEvent(
                id=str(uuid.uuid4()),
                bucket_key=key,
                created_at=datetime.now(UTC),
            )
        )
        self.db.flush()


class RedisRateLimiter:
    """Redis sorted-set sliding-window limiter used when REDIS_URL is configured."""

    def __init__(self, client: Any, *, prefix: str = "kotoba:rl:") -> None:
        self.client = client
        self.prefix = prefix

    def _rkey(self, key: str) -> str:
        return f"{self.prefix}{key}"

    def check(
        self,
        key: str,
        *,
        limit: int,
        window_seconds: int,
        error_message: str,
    ) -> None:
        rkey = self._rkey(key)
        now = time.time()
        cutoff = now - window_seconds

        pipe = self.client.pipeline()
        pipe.zremrangebyscore(rkey, "-inf", cutoff)
        pipe.zcard(rkey)
        pipe.zrange(rkey, 0, 0, withscores=True)
        _, current_count, oldest_entries = pipe.execute()

        if int(current_count) >= limit:
            oldest_ts = float(oldest_entries[0][1]) if oldest_entries else now
            retry_after = max(1, int(oldest_ts + window_seconds - now) + 1)
            raise RateLimitError(error_message, retry_after_seconds=retry_after)

        member = f"{now:.6f}:{uuid.uuid4().hex[:8]}"
        pipe_add = self.client.pipeline()
        pipe_add.zadd(rkey, {member: now})
        pipe_add.expire(rkey, max(window_seconds + 60, DEFAULT_RETENTION_SECONDS))
        pipe_add.execute()

    def check_cooldown(
        self,
        key: str,
        *,
        cooldown_seconds: int,
        error_message: str,
    ) -> None:
        rkey = self._rkey(key)
        now = time.time()
        latest_entries = self.client.zrange(rkey, -1, -1, withscores=True)
        if latest_entries:
            latest_ts = float(latest_entries[0][1])
            elapsed = now - latest_ts
            if elapsed < cooldown_seconds:
                wait = max(1, int(cooldown_seconds - elapsed) + 1)
                raise RateLimitError(
                    error_message.format(seconds=wait),
                    retry_after_seconds=wait,
                )

    def record(self, key: str) -> None:
        rkey = self._rkey(key)
        now = time.time()
        member = f"{now:.6f}:{uuid.uuid4().hex[:8]}"
        self.client.zadd(rkey, {member: now})
        self.client.expire(rkey, DEFAULT_RETENTION_SECONDS)


class RateLimiterRegistry:
    """Tracks bound DB engines/Redis test keys so tests can cleanly reset persistent buckets."""

    def __init__(self) -> None:
        self._engines: set[Engine] = set()
        self._redis_down_until: float = 0.0
        self._redis_warned: bool = False
        self._redis_clients: dict[str, Any] = {}

    def register_engine(self, engine: Any) -> None:
        if isinstance(engine, Engine):
            self._engines.add(engine)

    def get_redis_client(self, redis_url: str) -> Any | None:
        url = redis_url.strip()
        if not url:
            return None
        now = time.monotonic()
        if now < self._redis_down_until:
            return None

        try:
            import redis

            client = self._redis_clients.get(url)
            if client is None:
                client = redis.from_url(
                    url,
                    decode_responses=True,
                    socket_connect_timeout=0.25,
                    socket_timeout=0.5,
                )
            client.ping()
            self._redis_clients[url] = client
            return client
        except Exception as exc:
            if not self._redis_warned:
                logger.warning(
                    "Redis unavailable (%s); falling back to PostgreSQL/SQLite rate_limit_events.",
                    type(exc).__name__,
                )
                self._redis_warned = True
            self._redis_down_until = now + 60.0
            self._redis_clients.pop(url, None)
            return None

    def build(self, *, db: Session, settings: Settings) -> RateLimiterBackend:
        bind = db.get_bind()
        self.register_engine(bind)
        redis_client = self.get_redis_client(settings.redis_url)
        if redis_client is not None:
            return RedisRateLimiter(redis_client)
        return DatabaseRateLimiter(db)

    def reset(self) -> None:
        for engine in list(self._engines):
            try:
                session_factory = sessionmaker(bind=engine)
                with session_factory() as session:
                    session.execute(delete(RateLimitEvent))
                    session.commit()
            except SQLAlchemyError:
                pass


rate_limiter = RateLimiterRegistry()


def get_rate_limiter(*, db: Session, settings: Settings) -> RateLimiterBackend:
    """Return Redis limiter when REDIS_URL is configured and reachable, else DatabaseRateLimiter."""
    return rate_limiter.build(db=db, settings=settings)
