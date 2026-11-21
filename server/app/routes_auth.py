"""POST /v1/auth/token (CONTRACTS §6.5, ADR-0010)."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Form
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from server.app.accounts import verify_password
from server.app.deps import ClockDep, DbDep, LoginLimiterDep, SettingsDep, rate_limited
from server.app.tokens import TOKEN_LIFETIME, issue_token

router = APIRouter(prefix="/v1/auth", tags=["auth"])


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    role: str


def _grant_error(code: str, description: str) -> JSONResponse:
    return JSONResponse({"error": code, "error_description": description}, status_code=400)


@router.post(
    "/token",
    summary="Sign in (OAuth2 password flow, a PoC shortcut)",
    response_model=TokenResponse,
    dependencies=[rate_limited("token")],
    responses={
        400: {"description": "OAuth2 error: `invalid_grant` or `unsupported_grant_type`."},
        429: {
            "description": "5 failed attempts in 10 minutes for this username (AUTH-3). "
            "The `Retry-After` header gives the seconds to wait."
        },
    },
)
def token(
    db: DbDep,
    settings: SettingsDep,
    clock: ClockDep,
    limiter: LoginLimiterDep,
    grant_type: Annotated[str | None, Form()] = None,
    username: Annotated[str | None, Form()] = None,
    password: Annotated[str | None, Form()] = None,
) -> TokenResponse | JSONResponse:
    """The OAuth2 **password grant**. This is a **proof-of-concept shortcut**: RFC 9700 says this
    grant MUST NOT be used, and it is not best practice. Production moves to authorization code
    with PKCE (ADR-0010).

    `username` is the teacher's email, compared without regard to letter case. A token lasts 12
    hours. After 5 failed attempts for a username within 10 minutes, the next attempt is 429; a
    successful log-in clears that username's failures."""
    if grant_type != "password":
        return _grant_error("unsupported_grant_type", "Only the password grant is supported.")
    if not settings.token_signing_key:
        issue_token(None, "", "", clock.now())  # raises the 503
    name = (username or "").strip().lower()
    limiter.check(name)
    with db.connection() as conn:
        row = conn.execute(
            "SELECT username, password_hash, role FROM accounts WHERE lower(username) = %s",
            (name,),
        ).fetchone()
    stored = row["password_hash"] if row else None
    if not verify_password(stored, password or "") or row is None:
        limiter.record_failure(name)
        return _grant_error("invalid_grant", "The username or password is wrong.")
    limiter.clear(name)
    access = issue_token(settings.token_signing_key, row["username"], row["role"], clock.now())
    return TokenResponse(
        access_token=access, expires_in=int(TOKEN_LIFETIME.total_seconds()), role=row["role"]
    )
