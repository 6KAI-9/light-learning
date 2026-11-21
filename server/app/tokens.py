"""Signed teacher tokens (CONTRACTS §6.5). Expiry is checked against the injected clock."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Annotated

import jwt
from fastapi import Depends, Request

from server.app.deps import ClockDep, SettingsDep
from server.app.errors import ApiError

TOKEN_LIFETIME = timedelta(hours=12)  # AUTH-3, ADR-0040
_ALGORITHM = "HS256"


@dataclass(frozen=True)
class Principal:
    username: str
    role: str


def _signing_key(key: str | None) -> str:
    if not key:
        raise ApiError(503, "service_unavailable", "Sign-in is not available.")
    return key


def issue_token(key: str | None, username: str, role: str, now: datetime) -> str:
    claims = {
        "sub": username,
        "role": role,
        "iat": int(now.timestamp()),
        "exp": int((now + TOKEN_LIFETIME).timestamp()),
    }
    return jwt.encode(claims, _signing_key(key), algorithm=_ALGORITHM)


def read_token(key: str | None, token: str, now: datetime) -> Principal:
    try:
        claims = jwt.decode(
            token,
            _signing_key(key),
            algorithms=[_ALGORITHM],
            options={"verify_exp": False, "verify_iat": False},
        )
        expires = int(claims["exp"])
        subject, role = str(claims["sub"]), str(claims["role"])
    except (jwt.InvalidTokenError, KeyError, TypeError, ValueError) as exc:
        raise ApiError(401, "not_authenticated", "Sign in again.") from exc
    if now.timestamp() >= expires:
        raise ApiError(401, "token_expired", "Your sign-in has expired. Sign in again.")
    return Principal(subject, role)


def _bearer(request: Request) -> str:
    header = request.headers.get("authorization", "")
    scheme, _, token = header.partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise ApiError(401, "not_authenticated", "Sign in first.")
    return token.strip()


def current_principal(request: Request, settings: SettingsDep, clock: ClockDep) -> Principal:
    return read_token(settings.token_signing_key, _bearer(request), clock.now())


def teacher_principal(principal: Annotated[Principal, Depends(current_principal)]) -> Principal:
    if principal.role not in {"teacher", "demo_teacher"}:
        raise ApiError(403, "forbidden", "This account cannot do that.")
    return principal


TeacherDep = Annotated[Principal, Depends(teacher_principal)]


def demo_teacher_principal(
    principal: Annotated[Principal, Depends(current_principal)],
) -> Principal:
    if principal.role != "demo_teacher":
        raise ApiError(403, "forbidden", "Only the demo account can reset the demo class.")
    return principal


DemoTeacherDep = Annotated[Principal, Depends(demo_teacher_principal)]


def admin_principal(principal: Annotated[Principal, Depends(current_principal)]) -> Principal:
    if principal.role != "admin":
        raise ApiError(403, "forbidden", "Only the admin account can do that.")
    return principal


AdminDep = Annotated[Principal, Depends(admin_principal)]
