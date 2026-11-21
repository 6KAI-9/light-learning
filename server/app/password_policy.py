"""The sign-up password rule (CONTRACTS §6.11): at least 10 characters, not a common password."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from server.app.errors import ApiError

MIN_PASSWORD_LENGTH = 10
MAX_PASSWORD_LENGTH = 128
COMMON_PASSWORDS_PATH = Path(__file__).resolve().parents[1] / "config" / "common_passwords.txt"


@lru_cache(maxsize=1)
def common_passwords() -> frozenset[str]:
    lines = COMMON_PASSWORDS_PATH.read_text(encoding="utf-8").splitlines()
    return frozenset(
        line.strip().lower() for line in lines if line.strip() and not line.startswith("#")
    )


def check_new_password(password: str) -> None:
    """Raise 422 `weak_password`. The message and details never contain the password."""
    if len(password) < MIN_PASSWORD_LENGTH:
        issue = "too_short"
    elif password.lower() in common_passwords():
        issue = "too_common"
    else:
        return
    raise ApiError(
        422,
        "weak_password",
        f"Choose a password of at least {MIN_PASSWORD_LENGTH} characters that is not a common one.",
        details=[{"field": "password", "issue": issue}],
    )
