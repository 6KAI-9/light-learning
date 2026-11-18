"""Writes the machine drafts for one language (AI-1, LNG-4). Only a person can review them."""

import csv
import json
from pathlib import Path

from tools.draft_translations.sources import source_hash
from tools.draft_translations.translate import Translator, check_slots

REVIEW_COLUMNS = (
    "key",
    "source_hash",
    "text_en",
    "draft_text",
    "final_text",
    "reviewer_initials",
    "reviewed_on",
)
LABEL = "Machine-translated, not yet reviewed"


def write_drafts(
    strings: dict[str, str], language: str, translator: Translator, out_dir: Path
) -> Path:
    keys = sorted(strings)
    drafts = translator.translate([strings[key] for key in keys], language)
    if len(drafts) != len(keys):
        raise ValueError("The translator returned a different number of sentences.")
    folder = out_dir / language
    folder.mkdir(parents=True, exist_ok=True)
    with (folder / f"review_{language}.csv").open("w", encoding="utf-8", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow(REVIEW_COLUMNS)
        for key, draft in zip(keys, drafts, strict=True):
            check_slots(strings[key], draft)
            writer.writerow([key, source_hash(strings[key]), strings[key], draft, "", "", ""])
    status = {
        "language": language,
        "review_status": "machine_translated",
        "label": LABEL,
        "translator": translator.name,
        "items": len(keys),
    }
    (folder / "status.json").write_text(
        json.dumps(status, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    return folder
