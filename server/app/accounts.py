"""Accounts and classes. There is no sign-up: they come from seeding or admin tooling (§6.5)."""

from __future__ import annotations

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

from server.app.db import DbConnection

_hasher = PasswordHasher()
# Verified when the username is unknown, so a wrong username takes as long as a wrong password.
_DECOY_HASH = _hasher.hash("light-learning-decoy-password")


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(stored_hash: str | None, password: str) -> bool:
    try:
        matched = _hasher.verify(stored_hash or _DECOY_HASH, password)
    except (VerificationError, InvalidHashError):
        return False
    return matched and stored_hash is not None


def upsert_account(conn: DbConnection, username: str, password: str | None, role: str) -> None:
    """Create or update an account. No password means the account cannot sign in."""
    row = conn.execute(
        "SELECT password_hash FROM accounts WHERE username = %s", (username,)
    ).fetchone()
    stored = row["password_hash"] if row else None
    unchanged = password is not None and verify_password(stored, password)
    password_hash = stored if unchanged else (hash_password(password) if password else None)
    conn.execute(
        """
        INSERT INTO accounts (username, password_hash, role) VALUES (%s, %s, %s)
        ON CONFLICT (username) DO UPDATE
        SET password_hash = EXCLUDED.password_hash, role = EXCLUDED.role
        """,
        (username, password_hash, role),
    )


def create_teacher(conn: DbConnection, username: str, password: str) -> None:
    upsert_account(conn, username, password, "teacher")


def create_class(conn: DbConnection, class_code: str, name: str, owner: str) -> None:
    conn.execute(
        "INSERT INTO classes (class_code, name, owner) VALUES (%s, %s, %s)",
        (class_code, name, owner),
    )
