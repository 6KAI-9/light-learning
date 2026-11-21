"""The release check (row 21, VOI-4, DAT-4, DEM-1): what fails and what only warns."""

import csv
import hashlib
import json
import re
from dataclasses import dataclass, field
from pathlib import Path

from tools.build_pack.output import content_hash

PLACEHOLDER = re.compile(r"\b(PLACEHOLDER|TBD|XXX)\b|lorem ipsum", re.IGNORECASE)
MIN_OPPORTUNITIES = 10


@dataclass
class Outcome:
    failures: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return not self.failures


def _load(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def _check_files(folder: Path, manifest: dict, out: Outcome) -> None:
    name = manifest["pack_id"]
    for entry in manifest["files"]:
        path = folder / entry["path"]
        if not path.is_file():
            out.failures.append(f"{name}: the file {entry['path']} is listed but missing.")
        elif hashlib.sha256(path.read_bytes()).hexdigest() != entry["sha256"]:
            out.failures.append(f"{name}: {entry['path']} was changed after the build.")
    if content_hash(manifest["files"]) != manifest["content_hash"]:
        out.failures.append(f"{name}: the content hash does not match the file list.")


def _check_placeholders(folder: Path, manifest: dict, out: Outcome) -> None:
    name = manifest["pack_id"]
    if manifest.get("has_placeholders"):
        listed = ", ".join(manifest.get("placeholder_items", [])) or "unnamed items"
        out.failures.append(f"{name}: placeholder content is still in the pack ({listed}).")
    for path in sorted(folder.glob("*.json")):
        if path.name == "manifest.json":
            continue
        for item in _load(path).get("items", []):
            if item.get("placeholder"):
                out.failures.append(f"{name}: {item['key']} is marked as a placeholder.")
            elif PLACEHOLDER.search(item.get("text") or ""):
                out.failures.append(f"{name}: {item['key']} still has placeholder text.")


def _check_one(folder: Path, frozen: dict, allow_fixture: bool, out: Outcome) -> dict | None:
    manifest_path = folder / "manifest.json"
    if not manifest_path.is_file():
        out.failures.append(f"{folder.name}: this pack is in the frozen release but not on disk.")
        return None
    manifest = _load(manifest_path)
    if manifest["content_hash"] != frozen["content_hash"]:
        out.failures.append(f"{manifest['pack_id']}: does not match the frozen release.")
    if manifest.get("fixture") and not allow_fixture:
        out.failures.append(f"{manifest['pack_id']}: this is a test pack, not a release pack.")
    _check_files(folder, manifest, out)
    _check_placeholders(folder, manifest, out)
    return manifest


def _check_newest(packs_dir: Path, release: dict, out: Outcome) -> None:
    """The release pack must be the newest data pack of its district (ADR-0031 item 4)."""
    index_path = packs_dir / "index.json"
    if not index_path.is_file():
        return
    listed = _load(index_path)["data_packs"]
    frozen_id = release["data_pack"]["pack_id"]
    mine = next((p for p in listed if p["pack_id"] == frozen_id), None)
    if mine is None:
        out.failures.append(f"{frozen_id}: the frozen release pack is not listed in index.json.")
        return
    same = [p for p in listed if p["district"] == mine["district"]]
    newest = max(same, key=lambda p: p["version"])
    if newest["version"] > mine["version"]:
        out.failures.append(
            f"The release names {frozen_id}, but index.json lists the newer {newest['pack_id']} "
            f"for the same district. Phones would use {newest['pack_id']} while demo mode checks "
            f"{frozen_id}. Freeze the newest pack, or remove the newer one from data/packs."
        )


def needed_keys(path: Path) -> list[str]:
    """Every key the screens use (app/screens/i18n/strings-needed.csv), in file order."""
    with path.open(encoding="utf-8-sig", newline="") as handle:
        return [row["key"] for row in csv.DictReader(handle) if row["key"]]


def _check_needed_keys(packs_dir: Path, release: dict, needed: Path, out: Outcome) -> None:
    """Each key the screens use must be in every shipped language pack (B-012)."""
    keys = needed_keys(needed)
    for frozen in release["language_packs"]:
        folder = packs_dir / frozen["pack_id"]
        if not (folder / "manifest.json").is_file():
            continue  # _check_one already said the pack is missing
        present = {
            item["key"]
            for path in folder.glob("*.json")
            if path.name != "manifest.json"
            for item in _load(path).get("items", [])
        }
        missing = [key for key in keys if key not in present]
        if missing:
            shown = ", ".join(missing[:5]) + (", ..." if len(missing) > 5 else "")
            out.failures.append(
                f"{frozen['pack_id']}: {len(missing)} of the {len(keys)} sentences the screens "
                f"use are missing, so those screens show English ({shown}). Add them to the "
                "data sheet and rebuild."
            )


def run_check(packs_dir: Path, allow_fixture: bool = False, needed: Path | None = None) -> Outcome:
    out = Outcome()
    release_path = packs_dir / "release.json"
    if not release_path.is_file():
        out.failures.append("There is no data/packs/release.json, so no release is frozen.")
        return out
    release = _load(release_path)
    data = _check_one(
        packs_dir / release["data_pack"]["pack_id"], release["data_pack"], allow_fixture, out
    )
    _check_newest(packs_dir, release, out)
    for frozen in release["language_packs"]:
        _check_one(packs_dir / frozen["pack_id"], frozen, allow_fixture, out)
    if needed is not None:
        _check_needed_keys(packs_dir, release, needed, out)
    on_disk = {p.name for p in packs_dir.iterdir() if (p / "manifest.json").is_file()}
    shipped = {release["data_pack"]["pack_id"]} | {p["pack_id"] for p in release["language_packs"]}
    for extra in sorted(on_disk - shipped):
        out.warnings.append(f"{extra} is in data/packs but not in the frozen release.")
    if data:
        if data["opportunity_count"] < MIN_OPPORTUNITIES:
            out.warnings.append(
                f"Only {data['opportunity_count']} verified opportunities: fewer than 10 (DAT-4)."
            )
        uncovered = [stage for stage, n in data["stage_coverage"].items() if n == 0]
        if uncovered:
            out.warnings.append(f"No verified opportunity for: {', '.join(uncovered)} (DAT-4).")
    return out
