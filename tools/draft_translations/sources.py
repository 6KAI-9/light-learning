"""Collects the English sentences a language pack needs (CONTRACTS §2.2.9, §4.4).

Official quotes are never collected: they are not language items (ENG-5).
"""

import csv
import hashlib
import json
from pathlib import Path


def source_hash(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _load(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def from_data_pack(folder: Path) -> dict[str, str]:
    """Names, questions, options, gap steps, documents and pathway steps, keyed as §4.4."""
    found: dict[str, str] = {}
    for question in _load(folder / "questions.json")["questions"]:
        found[question["prompt_key"]] = question["prompt_en"]
        for option in question["options"]:
            found[option["label_key"]] = option["label_en"]
    for opportunity in _load(folder / "opportunities.json")["opportunities"]:
        found[opportunity["name_key"]] = opportunity["name_en"]
        found[f"opp.{opportunity['opportunity_id']}.where"] = opportunity["where_text_en"]
        for condition in opportunity["conditions"]:
            if condition["step_key"] and condition["fix_step_en"]:
                found[condition["step_key"]] = condition["fix_step_en"]
                if condition.get("spoken_without_numbers_en") and "{" in condition["fix_step_en"]:
                    found[condition["step_key"] + ".no_number"] = condition[
                        "spoken_without_numbers_en"
                    ]
        for document in opportunity["documents"]:
            found[document["name_key"]] = document["name_en"]
            found[document["where_key"]] = document["where_to_get_en"]
        for step in opportunity["pathway_steps"]:
            found[step["text_key"]] = step["text_en"]
    return found


def from_strings_tab(path: Path) -> dict[str, str]:
    """Interface, summary, consent and explanation sentences the data team wrote."""
    if not path.is_file():
        return {}
    with path.open(encoding="utf-8-sig", newline="") as handle:
        rows = [row for row in csv.DictReader(handle) if row["text_en"]]
    found = {row["key"]: row["text_en"] for row in rows}
    for row in rows:
        if row["spoken_without_numbers_en"] and "{" in row["text_en"]:
            found[row["key"] + ".no_number"] = row["spoken_without_numbers_en"]
    return found
