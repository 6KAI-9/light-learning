"""Renders the missing clips of one language pack (ADR-0030, CONTRACTS §4.3)."""

import json
from dataclasses import dataclass, field
from pathlib import Path

from tools.render_audio.provider import SpeechProvider
from tools.render_audio.store import (
    CLIPS_DIR,
    clip_file,
    clip_hash,
    clip_text,
    speech_text,
    write_voice,
)


@dataclass
class RenderResult:
    rendered: list[str] = field(default_factory=list)
    kept: list[str] = field(default_factory=list)
    skipped_unreviewed: list[str] = field(default_factory=list)
    characters: int = 0  # characters sent to the speech service for the clips rendered
    unreviewed_characters: int = 0  # characters the unreviewed items would add once reviewed


def load_items(pack_folder: Path) -> list[dict]:
    items: list[dict] = []
    for name in sorted(p.name for p in pack_folder.glob("*.json") if p.name != "manifest.json"):
        items.extend(json.loads((pack_folder / name).read_text(encoding="utf-8"))["items"])
    return items


def render_pack(
    code: str,
    items: list[dict],
    provider: SpeechProvider | None,
    clips_dir: Path = CLIPS_DIR,
    dry_run: bool = False,
    voice_id: str = "",
) -> RenderResult:
    """One clip per reviewed item; a clip that already exists for its hash is never re-rendered."""
    result = RenderResult()
    voice_id = provider.voice_id if provider else voice_id
    for item in items:
        text = clip_text(item)
        if text is None:
            if item["review"]["status"] != "reviewed":
                result.skipped_unreviewed.append(item["key"])
                result.unreviewed_characters += len(speech_text(item) or "")
            continue
        hash_ = clip_hash(item["key"], text, voice_id)
        target = clip_file(code, hash_, clips_dir)
        if target.is_file():
            result.kept.append(item["key"])
            continue
        if dry_run or provider is None:
            result.rendered.append(item["key"])
            result.characters += len(text)
            continue
        body = provider.synthesize(text)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(body)
        result.rendered.append(item["key"])
        result.characters += len(text)
    if provider is not None and not dry_run:
        write_voice(code, provider.voice_id, provider.model_id, clips_dir)
    return result
