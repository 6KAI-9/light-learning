"""Server configuration, read only from environment variables (CONTRACTS §6.10)."""

from __future__ import annotations

import os
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

DEFAULT_RATE_LIMIT_PER_MINUTE = 120


def _optional(env: Mapping[str, str], name: str) -> str | None:
    value = env.get(name, "").strip()
    return value or None


@dataclass(frozen=True)
class Settings:
    """Every value is optional so the server starts, and /health answers, without any of them."""

    database_url: str | None = None
    token_signing_key: str | None = None
    pack_dir: Path | None = None
    allowed_origins: tuple[str, ...] = ()
    demo_teacher_password: str | None = None
    admin_password: str | None = None
    rate_limit_per_minute: int = DEFAULT_RATE_LIMIT_PER_MINUTE

    @classmethod
    def from_env(cls, env: Mapping[str, str] | None = None) -> Settings:
        source = os.environ if env is None else env
        pack_dir = _optional(source, "PACK_DIR")
        origins = source.get("ALLOWED_ORIGINS", "")
        return cls(
            database_url=_optional(source, "DATABASE_URL"),
            token_signing_key=_optional(source, "TOKEN_SIGNING_KEY"),
            pack_dir=Path(pack_dir) if pack_dir else None,
            allowed_origins=tuple(o.strip() for o in origins.split(",") if o.strip()),
            demo_teacher_password=_optional(source, "DEMO_TEACHER_PASSWORD"),
            admin_password=_optional(source, "ADMIN_PASSWORD"),
        )
