"""Writes a pack folder and data/packs/index.json (CONTRACTS §3, §3.1, ADR-0022)."""

import hashlib
import json
import shutil
from pathlib import Path

from tools.build_pack.report import BuildFailed, Problem


def to_json(value: object) -> str:
    """Stable text: two-space indent, real characters and a final newline."""
    return json.dumps(value, ensure_ascii=False, indent=2) + "\n"


def file_entries(bodies: dict[str, bytes]) -> list[dict]:
    return [
        {"path": path, "bytes": len(body), "sha256": hashlib.sha256(body).hexdigest()}
        for path, body in sorted(bodies.items())
    ]


def content_hash(files: list[dict]) -> str:
    """SHA-256 over a path line and a hash line per file. The manifest is never listed."""
    ordered = sorted(files, key=lambda item: item["path"])
    text = "".join(f"{item['path']}\n{item['sha256']}\n" for item in ordered)
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def write_pack(out_dir: Path, pack_id: str, bodies: dict[str, bytes], manifest: dict) -> None:
    """Swaps in the finished folder, so a crash never leaves half a pack behind."""
    out_dir.mkdir(parents=True, exist_ok=True)
    building = out_dir / f".building-{pack_id}"
    shutil.rmtree(building, ignore_errors=True)
    building.mkdir()
    for path, body in bodies.items():
        (building / path).parent.mkdir(parents=True, exist_ok=True)
        (building / path).write_bytes(body)
    (building / "manifest.json").write_text(to_json(manifest), encoding="utf-8")
    target = out_dir / pack_id
    shutil.rmtree(target, ignore_errors=True)
    building.rename(target)


def _load(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def _language_entry(folder: Path, manifest: dict) -> dict:
    items = _load(folder / "ui.json")["items"]
    spoken = [i["speech"]["spoken_text"] for i in items if i["key"] == manifest["name_item"]]
    if not spoken:
        raise BuildFailed(
            [
                Problem(
                    "language pack",
                    "name_item",
                    manifest["pack_id"],
                    "this language pack has no sentence that speaks its name.",
                )
            ]
        )
    return {
        "pack_id": manifest["pack_id"],
        "language": manifest["language"],
        "version": manifest["version"],
        "native_name": manifest["native_name"],
        "speech_lang": manifest["speech_lang"],
        "name_spoken": spoken[0],
        "bundled": manifest["bundled"],
        "review_status": manifest["review_status"],
        "data_packs": manifest["data_packs"],
        "content_hash": manifest["content_hash"],
        "fixture": manifest.get("fixture", False),
    }


def write_index(out_dir: Path) -> None:
    """Lists whatever packs are on disk, so a new pack needs no code change (LNG-1)."""
    data_packs, language_packs = [], []
    for folder in sorted(out_dir.iterdir()):
        manifest_path = folder / "manifest.json"
        if folder.name.startswith(".") or not manifest_path.is_file():
            continue
        manifest = _load(manifest_path)
        if "language" in manifest:
            language_packs.append(_language_entry(folder, manifest))
        else:
            entry = {
                "pack_id": manifest["pack_id"],
                "district": manifest["district"],
                "version": manifest["version"],
            }
            if "state" in manifest:
                entry["state"] = manifest["state"]
            entry["content_hash"] = manifest["content_hash"]
            entry["fixture"] = manifest.get("fixture", False)
            data_packs.append(entry)
    index = {"schema_version": 1, "data_packs": data_packs, "language_packs": language_packs}
    (out_dir / "index.json").write_text(to_json(index), encoding="utf-8")


def write_release(
    out_dir: Path, data_pack: str, language_packs: list[str], app_version: str, fixture: bool
) -> None:
    """Freezes what this build made (row 21, DEM-1). Demo mode and release_check compare to it."""

    def frozen(pack_id: str) -> dict:
        return {
            "pack_id": pack_id,
            "content_hash": _load(out_dir / pack_id / "manifest.json")["content_hash"],
        }

    release = {
        "schema_version": 1,
        "app_version": app_version,
        "data_pack": frozen(data_pack),
        "language_packs": [frozen(pack_id) for pack_id in language_packs],
        "fixture": fixture,
    }
    (out_dir / "release.json").write_text(to_json(release), encoding="utf-8")
