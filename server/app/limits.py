"""Request size limits and in-memory rate limiting (CONTRACTS §6.2, §6.4, §6.8)."""

from __future__ import annotations

import math
import threading
import time
from collections.abc import Callable
from datetime import datetime, timedelta

from starlette.types import ASGIApp, Message, Receive, Scope, Send

from server.app.errors import ApiError, error_response

SYNC_BODY_LIMIT = 256 * 1024
DEFAULT_BODY_LIMIT = 16 * 1024
_WINDOW_SECONDS = 60.0
_METHODS_WITH_BODY = {"POST", "PUT", "PATCH"}


def body_limit_for(path: str) -> int:
    return SYNC_BODY_LIMIT if path == "/v1/sync" else DEFAULT_BODY_LIMIT


class BodySizeLimit:
    """Read the whole body, up to the limit, before any route sees it."""

    def __init__(self, app: ASGIApp, limit_for: Callable[[str], int] = body_limit_for) -> None:
        self.app = app
        self.limit_for = limit_for

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope["method"] not in _METHODS_WITH_BODY:
            await self.app(scope, receive, send)
            return
        limit = self.limit_for(scope["path"])
        body = bytearray()
        more = True
        while more:
            message = await receive()
            if message["type"] != "http.request":
                await self.app(scope, receive, send)
                return
            body.extend(message.get("body", b""))
            more = message.get("more_body", False)
            if len(body) > limit:
                response = error_response(413, "payload_too_large", "The request is too large.")
                await response(scope, receive, send)
                return

        delivered = False

        async def replay() -> Message:
            nonlocal delivered
            if delivered:
                return await receive()
            delivered = True
            return {"type": "http.request", "body": bytes(body), "more_body": False}

        await self.app(scope, replay, send)


class RateLimiter:
    """A fixed window per client, kept only in memory (AI-2)."""

    def __init__(self, per_minute: int, now: Callable[[], float] = time.monotonic) -> None:
        self.per_minute = per_minute
        self._now = now
        self._lock = threading.Lock()
        self._windows: dict[tuple[str, str], tuple[float, int]] = {}

    def check(self, bucket: str, client: str) -> None:
        moment = self._now()
        with self._lock:
            self._windows = {
                key: window
                for key, window in self._windows.items()
                if moment - window[0] < _WINDOW_SECONDS
            }
            started, used = self._windows.get((bucket, client), (moment, 0))
            if used >= self.per_minute:
                retry_after = max(1, math.ceil(_WINDOW_SECONDS - (moment - started)))
                raise ApiError(
                    429,
                    "rate_limited",
                    "Too many requests. Try again later.",
                    headers={"Retry-After": str(retry_after)},
                )
            self._windows[(bucket, client)] = (started, used + 1)


class AttemptLimiter:
    """At most `limit` failed attempts per `window` for one key, counted on the injected clock
    (AUTH-3, ADR-0040 (7)).

    A sliding window kept only in memory. Keys are what the client typed, so the caller
    normalises them first. Only failures count, and a success clears the key's failures."""

    def __init__(self, now: Callable[[], datetime], limit: int, window: timedelta) -> None:
        self._now = now
        self.limit = limit
        self.window = window
        self._lock = threading.Lock()
        self._failures: dict[str, list[datetime]] = {}

    def _prune(self, moment: datetime) -> None:
        self._failures = {
            k: kept
            for k, times in self._failures.items()
            if (kept := [t for t in times if moment - t < self.window])
        }

    def check(self, key: str) -> None:
        """Raise 429 when the key already has `limit` failures inside the window."""
        moment = self._now()
        with self._lock:
            self._prune(moment)
            times = self._failures.get(key, [])
            if len(times) >= self.limit:
                wait = times[0] + self.window - moment
                raise ApiError(
                    429,
                    "rate_limited",
                    "Too many failed sign-in attempts. Try again later.",
                    headers={"Retry-After": str(max(1, math.ceil(wait.total_seconds())))},
                )

    def record_failure(self, key: str) -> None:
        with self._lock:
            self._failures.setdefault(key, []).append(self._now())

    def clear(self, key: str) -> None:
        with self._lock:
            self._failures.pop(key, None)
