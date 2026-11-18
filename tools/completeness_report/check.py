"""Checks one language pack's items against the voice rules (VOI-2, VOI-3, LNG-2, AI-1)."""

import re
from collections import defaultdict
from pathlib import Path

# The sentences the report lists one by one, with route and review status.
LISTED = ("prompt", "explanation", "summary_sentence")
SLOT = re.compile(r"\{[a-z_]+\}")


def _problem(key: str, kind: str, message: str) -> dict:
    return {"key": key, "kind": kind, "message": message}


def item_problems(item: dict, folder: Path) -> list[dict]:
    """Hard problems: any one fails the report (row 20)."""
    key, speech = item["key"], item.get("speech", {})
    problems = []
    for field in ("spoken_text", "no_number_text"):
        value = speech.get(field)
        if value is not None and not isinstance(value, str):
            problems.append(
                _problem(
                    key, "stitched", f"{field} must be one whole sentence, not a list of parts."
                )
            )
    spoken, plain = speech.get("spoken_text"), speech.get("no_number_text")
    routes = speech.get("routes", [])
    if item.get("slots"):
        if not plain:
            problems.append(
                _problem(
                    key,
                    "number_no_fallback",
                    "has a number, name or date but no sentence without one.",
                )
            )
        elif SLOT.search(plain) or re.search(r"\d", plain):
            problems.append(
                _problem(
                    key, "number_in_fallback", "the sentence without a number still holds one."
                )
            )
        if not routes:
            problems.append(
                _problem(
                    key,
                    "number_no_route",
                    "has a number but no device speech or pre-rendered clip.",
                )
            )
    if "device" in routes and not spoken:
        problems.append(
            _problem(key, "empty_device_text", "claims device speech but has no spoken text.")
        )
    if "prerendered" in routes:
        audio = speech.get("audio")
        if not audio or not (folder / audio).is_file():
            problems.append(
                _problem(key, "missing_clip", f"pre-rendered clip {audio!r} is not in the pack.")
            )
    review = item.get("review", {})
    if review.get("status") == "reviewed" and not review.get("reviewer_initials"):
        problems.append(
            _problem(key, "reviewed_without_person", "marked reviewed with no reviewer initials.")
        )
    if not item.get("text"):
        problems.append(_problem(key, "no_text", "has no text."))
    return problems


def summarise(manifest: dict, items: list[dict], folder: Path) -> dict:
    by_category: dict[str, dict[str, int]] = defaultdict(
        lambda: {"total": 0, "with_text": 0, "with_voice_route": 0, "reviewed": 0}
    )
    problems, sentences, text_only = [], [], []
    for item in items:
        counts = by_category[item["category"]]
        routes = item.get("speech", {}).get("routes", [])
        counts["total"] += 1
        counts["with_text"] += bool(item.get("text"))
        counts["with_voice_route"] += bool(routes)
        counts["reviewed"] += item.get("review", {}).get("status") == "reviewed"
        problems += item_problems(item, folder)
        if not routes:
            text_only.append(item["key"])
        if item["category"] in LISTED:
            sentences.append(
                {
                    "key": item["key"],
                    "category": item["category"],
                    "routes": routes,
                    "review_status": item.get("review", {}).get("status"),
                }
            )
    totals = {
        name: sum(c[name] for c in by_category.values())
        for name in ("total", "with_text", "with_voice_route", "reviewed")
    }
    return {
        "pack_id": manifest["pack_id"],
        "language": manifest["language"],
        "review_status": manifest["review_status"],
        "fixture": manifest.get("fixture", False),
        "totals": totals,
        "by_category": dict(sorted(by_category.items())),
        "text_only_keys": sorted(text_only),
        "sentences": sorted(sentences, key=lambda s: s["key"]),
        "problems": problems,
    }
