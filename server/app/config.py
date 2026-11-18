"""Server configuration, read only from environment variables (CONTRACTS §6.10)."""

from __future__ import annotations

import os
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path


def _optional(env: Mapping[str, str], name: str) -> str | None:
    value = env.get(name, "").strip()
    return value or None


@dataclass(frozen=True)
class Settings:
    """Every value is optional so the server starts, and /health answers, without any of them."""

    pack_dir: Path | None = None
    allowed_origins: tuple[str, ...] = ()

    @classmethod
    def from_env(cls, env: Mapping[str, str] | None = None) -> Settings:
        source = os.environ if env is None else env
        pack_dir = _optional(source, "PACK_DIR")
        origins = source.get("ALLOWED_ORIGINS", "")
        return cls(
            pack_dir=Path(pack_dir) if pack_dir else None,
            allowed_origins=tuple(o.strip() for o in origins.split(",") if o.strip()),
        )
