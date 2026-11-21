"""Read the data pack at PACK_DIR (CONTRACTS §3). A bad pack counts as no pack."""

from __future__ import annotations

import hashlib
import json
import logging
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class Opportunity:
    opportunity_id: str
    sensitive: bool
    condition_ids: frozenset[str]
    record: Mapping[str, Any]


@dataclass(frozen=True)
class Pack:
    pack_id: str
    pack_hash: str
    opportunities: Mapping[str, Opportunity]
    # District IDs from `index.json` beside the pack, and the pack's own (CONTRACTS §3, §6.11).
    districts: frozenset[str] = frozenset()

    @property
    def flagged_ids(self) -> list[str]:
        return [o.opportunity_id for o in self.opportunities.values() if o.sensitive]


def _verify_files(pack_dir: Path, files: list[dict[str, Any]]) -> None:
    root = pack_dir.resolve()
    for entry in files:
        path = (root / entry["path"]).resolve()
        if not path.is_relative_to(root):
            raise ValueError("pack file outside the pack")
        if hashlib.sha256(path.read_bytes()).hexdigest() != entry["sha256"]:
            raise ValueError("pack file does not match its manifest")


def _parse_opportunity(record: dict[str, Any]) -> Opportunity:
    opportunity_id = record["opportunity_id"]
    sensitive = record["sensitive"]
    if not isinstance(opportunity_id, str) or not isinstance(sensitive, bool):
        raise ValueError("opportunity identity is invalid")
    conditions = frozenset(c["condition_id"] for c in record.get("conditions", []))
    return Opportunity(opportunity_id, sensitive, conditions, record)


def _known_districts(pack_dir: Path, manifest: dict[str, Any]) -> frozenset[str]:
    found = {manifest["district"]} if isinstance(manifest.get("district"), str) else set()
    try:
        index = json.loads((pack_dir.parent / "index.json").read_text(encoding="utf-8"))
        found.update(
            entry["district"]
            for entry in index["data_packs"]
            if isinstance(entry.get("district"), str)
        )
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        pass  # no readable index: the pack's own district is all we know
    return frozenset(found)


def _read_pack(pack_dir: Path) -> Pack:
    manifest = json.loads((pack_dir / "manifest.json").read_text(encoding="utf-8"))
    pack_id, pack_hash = manifest["pack_id"], manifest["content_hash"]
    if not (isinstance(pack_id, str) and pack_id and isinstance(pack_hash, str) and pack_hash):
        raise ValueError("manifest identity is invalid")
    _verify_files(pack_dir, manifest["files"])
    loaded = json.loads((pack_dir / "opportunities.json").read_text(encoding="utf-8"))
    records = loaded["opportunities"] if isinstance(loaded, dict) else loaded
    parsed = [_parse_opportunity(record) for record in records]
    districts = _known_districts(pack_dir, manifest)
    return Pack(pack_id, pack_hash, {o.opportunity_id: o for o in parsed}, districts)


def load_pack(pack_dir: Path | None) -> Pack | None:
    if pack_dir is None:
        return None
    try:
        return _read_pack(pack_dir)
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as exc:
        logger.warning("data pack not loaded: %s", type(exc).__name__)
        return None
