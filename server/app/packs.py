"""Read the data pack at PACK_DIR (CONTRACTS §3). A bad pack counts as no pack."""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass
from pathlib import Path

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class Pack:
    pack_id: str
    pack_hash: str


def load_pack(pack_dir: Path | None) -> Pack | None:
    if pack_dir is None:
        return None
    try:
        manifest = json.loads((pack_dir / "manifest.json").read_text(encoding="utf-8"))
        pack_id = manifest["pack_id"]
        pack_hash = manifest["content_hash"]
    except (OSError, ValueError, KeyError, TypeError) as exc:
        logger.warning("data pack not loaded: %s", type(exc).__name__)
        return None
    if not (isinstance(pack_id, str) and pack_id and isinstance(pack_hash, str) and pack_hash):
        logger.warning("data pack not loaded: manifest identity is invalid")
        return None
    return Pack(pack_id=pack_id, pack_hash=pack_hash)
