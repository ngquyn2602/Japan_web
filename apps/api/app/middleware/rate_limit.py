"""In-memory sliding-window rate limiter with X-Forwarded-For extraction."""

from __future__ import annotations

import threading
import time
from collections import defaultdict, deque

from fastapi import Request

from app.core.errors import RateLimitError


def get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        first = forwarded.split(",")[0].strip()
        if first:
            return first
    if request.client and request.client.host:
        return request.client.host
    return "127.0.0.1"


class SlidingWindowLimiter:
    """Thread-safe in-memory sliding-window rate limiter."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._buckets: dict[str, deque[float]] = defaultdict(deque)

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()

    def check(
        self,
        key: str,
        *,
        limit: int,
        window_seconds: int,
        error_message: str,
    ) -> None:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            bucket = self._buckets[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= limit:
                retry_after = max(1, int(bucket[0] + window_seconds - now) + 1)
                raise RateLimitError(error_message, retry_after_seconds=retry_after)
            bucket.append(now)

    def check_cooldown(
        self,
        key: str,
        *,
        cooldown_seconds: int,
        error_message: str,
    ) -> None:
        now = time.monotonic()
        with self._lock:
            bucket = self._buckets[key]
            if bucket:
                elapsed = now - bucket[-1]
                if elapsed < cooldown_seconds:
                    wait = max(1, int(cooldown_seconds - elapsed) + 1)
                    raise RateLimitError(
                        error_message.format(seconds=wait),
                        retry_after_seconds=wait,
                    )

    def record(self, key: str) -> None:
        with self._lock:
            self._buckets[key].append(time.monotonic())


rate_limiter = SlidingWindowLimiter()
