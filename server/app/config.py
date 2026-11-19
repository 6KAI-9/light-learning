"""Server configuration, read only from environment variables (CONTRACTS §6.10)."""

from __future__ import annotations

import os
from collections.abc import Mapping
from dataclasses import dataclass, field
from pathlib import Path

DEFAULT_RATE_LIMIT_PER_MINUTE = 120
DEFAULT_ASK_MODEL = "claude-haiku-5-5"
DEFAULT_LLM_BASE_URL = "https://api.anthropic.com"
DEFAULT_ASK_TIMEOUT_SECONDS = 3.5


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
    # Never shown in repr, so a logged Settings cannot leak the key.
    llm_api_key: str | None = field(default=None, repr=False)
    llm_model: str = DEFAULT_ASK_MODEL
    llm_base_url: str = DEFAULT_LLM_BASE_URL
    ask_timeout_seconds: float = DEFAULT_ASK_TIMEOUT_SECONDS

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
            llm_api_key=_optional(source, "ANTHROPIC_API_KEY") or _optional(source, "LLM_API_KEY"),
            llm_model=_optional(source, "ASK_MODEL")
            or _optional(source, "LLM_MODEL")
            or DEFAULT_ASK_MODEL,
            llm_base_url=_optional(source, "LLM_BASE_URL") or DEFAULT_LLM_BASE_URL,
        )
