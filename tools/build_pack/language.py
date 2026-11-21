"""Builds a language pack from the sheet (CONTRACTS §4, ADR-0022, AI-1, LNG-4).

Review status comes only from a person's entry in the sheet's review tab. A machine draft is
never marked reviewed.
"""

import csv
import hashlib
import json
import re
from dataclasses import dataclass
from pathlib import Path

from tools.build_pack.clips import attach_clips, carry_over_audio
from tools.build_pack.output import content_hash, file_entries, to_json, write_index, write_pack
from tools.build_pack.report import BuildFailed, Problem
from tools.build_pack.sheets import Sheets
from tools.render_audio.store import CLIPS_DIR

NAME_ITEM = "ui.language_name"
BUNDLED = {"en", "hi"}
SPEECH_LANG = {"en": "en-IN", "hi": "hi-IN", "te": "te-IN"}
DISTRICT_PREFIXES = ("opp", "cond", "doc", "step", "link", "faq")
CATEGORY = {
    "ui": "ui",
    "common": "ui",
    "district": "ui",
    "state": "ui",
    "link": "ui",
    "faq": "ui",
    "prompt": "prompt",
    "option": "option",
    "opp": "explanation",
    "cond": "gap_step",
    "doc": "document",
    "step": "pathway_step",
    "timing": "timing",
    "summary": "summary_sentence",
    "consent": "consent",
    "ask": "ask",
}
SLOT = re.compile(r"\{([a-z_]+)\}")
SLOT_KINDS = {
    "months": "months",
    "count": "number",
    "date": "date",
    "month": "month",
    "name": "name",
    "opportunity": "name",
}
PLACEHOLDER = re.compile(r"\b(PLACEHOLDER|TBD|XXX)\b|lorem ipsum", re.IGNORECASE)
NO_NUMBER = ".no_number"


def source_hash(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


@dataclass(frozen=True)
class Translation:
    text: str
    reviewed: bool
    initials: str | None = None
    reviewed_on: str | None = None


def read_review(path: Path) -> dict[str, dict[str, str]]:
    """Rows of a review tab or a machine-draft file by key. Missing file means no rows."""
    if not path.is_file():
        return {}
    with path.open(encoding="utf-8-sig", newline="") as handle:
        return {row["key"]: row for row in csv.DictReader(handle)}


def translation_of(
    key: str, english: str, rows: dict[str, dict[str, str]], drafts: dict[str, dict[str, str]]
) -> Translation:
    """A person's final text if it is signed and matches today's English, else the draft."""
    row = rows.get(key)
    if row and row["final_text"].strip():
        signed = row["reviewer_initials"].strip() and row["reviewed_on"].strip()
        if signed and row["source_hash"] == source_hash(english):
            return Translation(
                row["final_text"].strip(),
                True,
                row["reviewer_initials"].strip(),
                row["reviewed_on"].strip(),
            )
    for source in (row, drafts.get(key)):
        if source and source["draft_text"].strip():
            return Translation(source["draft_text"].strip(), False)
    return Translation("", False)


def english_items(sheets: Sheets, data_strings: dict[str, str]) -> dict[str, dict]:
    """Every English sentence by key, with its no-number sentence where the sheet gives one."""
    found = {key: {"text": text, "plain": None} for key, text in data_strings.items()}
    for row in sheets["strings"]:
        found[row["key"]] = {
            "text": row["text_en"],
            "plain": row["spoken_without_numbers_en"] or None,
        }
    for key in [k for k in found if k.endswith(NO_NUMBER)]:
        plain = found.pop(key)["text"]
        base = found.get(key[: -len(NO_NUMBER)])
        if base and not base["plain"]:
            base["plain"] = plain
    return found


def _reviewed(
    translated: Translation, plain: Translation | None, slots: list, language: str
) -> bool:
    """A translated sentence with slots is reviewed only if its no-number sentence is too."""
    if not translated.reviewed:
        return False
    return language == "en" or not slots or (plain is not None and plain.reviewed)


def _item(
    key: str, english: dict, translated: Translation, plain: Translation | None, language: str
) -> dict:
    text = translated.text
    slots = [
        {"name": n, "kind": SLOT_KINDS.get(n, "number")} for n in SLOT.findall(english["text"])
    ]
    return {
        "key": key,
        "category": "pathway_step"
        if key.endswith(".where") and key.startswith("opp.")
        else CATEGORY[key.split(".")[0]],
        "text": text,
        "slots": slots,
        "speech": {
            "spoken_text": text,
            "no_number_text": (plain.text or None) if slots and plain else None,
            "audio": None,
            "routes": ["device"] if text else [],
        },
        "review": {
            "status": "reviewed"
            if _reviewed(translated, plain, slots, language)
            else "machine_translated",
            "reviewer_initials": translated.initials,
            "reviewed_on": translated.reviewed_on,
            "source_hash": source_hash(english["text"]),
        },
        "placeholder": bool(PLACEHOLDER.search(text)),
    }


def language_pack_files(code: str, english: dict[str, dict], district: str, rows, drafts):
    """Returns (ui items, district items) for one language code."""
    ui, local = [], []
    for key in sorted(english):
        prefix = key.split(".")[0]
        if prefix not in CATEGORY or key.endswith(NO_NUMBER):
            continue
        entry = english[key]
        plain = None
        if SLOT.search(entry["text"]) and entry["plain"]:
            plain = (
                Translation(entry["plain"], False)
                if code == "en"
                else translation_of(key + NO_NUMBER, entry["plain"], rows, drafts)
            )
        if code == "en":
            row = rows.get(key)
            reviewed = bool(
                row
                and row["reviewer_initials"].strip()
                and row["reviewed_on"].strip()
                and row["source_hash"] == source_hash(entry["text"])
            )
            translated = Translation(
                entry["text"],
                reviewed,
                row["reviewer_initials"].strip() if reviewed else None,
                row["reviewed_on"].strip() if reviewed else None,
            )
        else:
            translated = translation_of(key, entry["text"], rows, drafts)
        (local if prefix in DISTRICT_PREFIXES else ui).append(
            _item(key, entry, translated, plain, code)
        )
    return ui, local


def _earlier_districts(folder: Path, encoded: dict[str, bytes], data_pack: str) -> list[str]:
    """Keeps the district files of data packs already built into this language pack."""
    packs = {data_pack}
    manifest_path = folder / "manifest.json"
    if manifest_path.is_file():
        packs |= set(json.loads(manifest_path.read_text(encoding="utf-8"))["data_packs"])
        for path in folder.glob("district-*.json"):
            encoded.setdefault(path.name, path.read_bytes())
    return sorted(packs)


def _earlier_states(folder: Path, ui: list[dict]) -> list[dict]:
    """State names of data packs built earlier stay in ui.json (one file serves every district)."""
    path = folder / "ui.json"
    if not path.is_file():
        return ui
    known = {item["key"] for item in ui}
    old = json.loads(path.read_text(encoding="utf-8"))["items"]
    kept = [i for i in old if i["key"].startswith("state.") and i["key"] not in known]
    return sorted(ui + kept, key=lambda item: item["key"])


def build_language_pack(code, sheets, data_strings, data_pack, settings, drafts_dir=None):
    """Writes data/packs/lang-<code>-v<n>/ and refreshes index.json. Returns the manifest."""
    english = english_items(sheets, data_strings)
    rows = read_review(settings.sheets_dir / f"review_{code}.csv")
    drafts = read_review(drafts_dir / code / f"review_{code}.csv") if drafts_dir else {}
    ui, local = language_pack_files(code, english, settings.district, rows, drafts)
    if not any(item["key"] == NAME_ITEM for item in ui):
        raise BuildFailed(
            [
                Problem(
                    "strings",
                    "key",
                    NAME_ITEM,
                    "add a row for ui.language_name: the language's name.",
                )
            ]
        )
    ui = _earlier_states(settings.out_dir / f"lang-{code}-v{settings.version}", ui)
    clips = attach_clips(code, ui + local, settings.clips_dir or CLIPS_DIR)
    bodies = {
        "ui.json": to_json({"items": ui}),
        f"district-{settings.district}.json": to_json({"items": local}),
    }
    encoded = {path: text.encode("utf-8") for path, text in bodies.items()}
    pack_id = f"lang-{code}-v{settings.version}"
    data_packs = _earlier_districts(settings.out_dir / pack_id, encoded, data_pack)
    encoded.update(clips)
    carry_over_audio(encoded, settings.out_dir / pack_id)
    files = file_entries(encoded)
    items = [
        i
        for path, body in encoded.items()
        if path.endswith(".json")
        for i in json.loads(body)["items"]
    ]
    placeholders = [item["key"] for item in items if item["placeholder"]]
    reviewed = sum(1 for item in items if item["review"]["status"] == "reviewed")
    name = next(item["text"] for item in ui if item["key"] == NAME_ITEM)
    manifest = {
        "schema_version": 1,
        "pack_id": f"lang-{code}-v{settings.version}",
        "language": code,
        "version": settings.version,
        "native_name": name,
        "name_item": NAME_ITEM,
        "speech_lang": SPEECH_LANG.get(code, code),
        "bundled": code in BUNDLED,
        "review_status": "reviewed" if items and reviewed == len(items) else "machine_translated",
        "data_packs": data_packs,
        "completeness": {
            "total": len(items),
            "with_text": sum(1 for item in items if item["text"]),
            "with_voice_route": sum(1 for item in items if item["speech"]["routes"]),
            "reviewed": reviewed,
        },
        "has_placeholders": bool(placeholders),
        "placeholder_items": placeholders,
        "fixture": settings.fixture,
        "content_hash": content_hash(files),
        "files": files,
    }
    write_pack(settings.out_dir, manifest["pack_id"], encoded, manifest)
    write_index(settings.out_dir)
    return manifest
