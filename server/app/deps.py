"""Request-scoped access to the application's shared objects."""

from __future__ import annotations

from typing import Annotated

from fastapi import Depends, Request

from server.app.clock import Clock
from server.app.config import Settings
from server.app.db import Database
from server.app.limits import RateLimiter
from server.app.packs import Pack


def _db(request: Request) -> Database:
    return request.app.state.db


def _clock(request: Request) -> Clock:
    return request.app.state.clock


def _pack(request: Request) -> Pack | None:
    return request.app.state.pack


def _settings(request: Request) -> Settings:
    return request.app.state.settings


DbDep = Annotated[Database, Depends(_db)]
ClockDep = Annotated[Clock, Depends(_clock)]
PackDep = Annotated[Pack | None, Depends(_pack)]
SettingsDep = Annotated[Settings, Depends(_settings)]


def rate_limited(bucket: str):
    """A dependency that counts this request against the caller's limit for `bucket`."""

    def check(request: Request) -> None:
        limiter: RateLimiter = request.app.state.rate_limiter
        limiter.check(bucket, request.client.host if request.client else "unknown")

    return Depends(check)
