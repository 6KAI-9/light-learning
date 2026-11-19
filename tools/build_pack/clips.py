"""Adds stored audio clips to a language pack (CONTRACTS §4.3, ADR-0030).

A clip is used only when one exists for the exact hash of the item's key, the text it would say
and the stored voice. Otherwise the item keeps the `device` route alone. Nothing is ever joined.
"""

import json
from pathlib import Path

from tools.render_audio.store import audio_path, clip_file, clip_hash, clip_text, read_voice


def attach_clips(code: str, items: list[dict], clips_dir: Path) -> dict[str, bytes]:
    """Sets `speech.audio` and the `prerendered` route, and returns the clip files to copy."""
    voice = read_voice(code, clips_dir)
    found: dict[str, bytes] = {}
    if voice is None:
        return found
    for item in items:
        text = clip_text(item)
        if text is None:
            continue
        hash_ = clip_hash(item["key"], text, voice)
        source = clip_file(code, hash_, clips_dir)
        if not source.is_file():
            continue
        path = audio_path(hash_)
        found[path] = source.read_bytes()
        item["speech"]["audio"] = path
        if "prerendered" not in item["speech"]["routes"]:
            item["speech"]["routes"].append("prerendered")
    return found


def carry_over_audio(encoded: dict[str, bytes], earlier_folder: Path) -> None:
    """District files kept from an earlier build still point at their clips; keep those too."""
    for name, body in list(encoded.items()):
        if not name.endswith(".json"):
            continue
        for item in json.loads(body)["items"]:
            path = item["speech"].get("audio")
            source = earlier_folder / path if path else None
            if path and path not in encoded and source and source.is_file():
                encoded[path] = source.read_bytes()
