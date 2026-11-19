"""The committed clip store and the rule for what a clip says (CONTRACTS §4.3, ADR-0030).

A clip lives at `clips/<code>/<hash>.mp3`. Its hash covers the item key, the exact text spoken and
the voice, so a changed sentence or voice gets a new clip and an unchanged one is never re-rendered.
`clips/<code>/voice.json` records which voice the stored clips were made with.
"""

import hashlib
import json
from pathlib import Path

CLIPS_DIR = Path(__file__).resolve().parent / "clips"
AUDIO_FOLDER = "audio"


def clip_text(item: dict) -> str | None:
    """The one sentence to render for an item, or None if it must not be rendered.

    Only reviewed items are rendered. An item with slots is rendered from its `no_number_text`,
    never from text with a number in it. Nothing is ever joined together (VOI-3).
    """
    if item["review"]["status"] != "reviewed" or item.get("placeholder"):
        return None
    return speech_text(item)


def speech_text(item: dict) -> str | None:
    """The sentence that would be spoken, whatever the review status (for budgeting only)."""
    speech = item["speech"]
    text = speech["no_number_text"] if item["slots"] else speech["spoken_text"]
    return text.strip() if text and text.strip() else None


def clip_hash(key: str, text: str, voice_id: str) -> str:
    return hashlib.sha256("\x00".join((key, text, voice_id)).encode("utf-8")).hexdigest()


def clip_file(code: str, hash_: str, clips_dir: Path = CLIPS_DIR) -> Path:
    return clips_dir / code / f"{hash_}.mp3"


def audio_path(hash_: str) -> str:
    """The path of a clip inside a language pack."""
    return f"{AUDIO_FOLDER}/{hash_}.mp3"


def read_voice(code: str, clips_dir: Path = CLIPS_DIR) -> str | None:
    path = clips_dir / code / "voice.json"
    if not path.is_file():
        return None
    return json.loads(path.read_text(encoding="utf-8")).get("voice_id") or None


def write_voice(code: str, voice_id: str, model_id: str, clips_dir: Path = CLIPS_DIR) -> None:
    folder = clips_dir / code
    folder.mkdir(parents=True, exist_ok=True)
    body = {"voice_id": voice_id, "model_id": model_id, "provider": "elevenlabs"}
    (folder / "voice.json").write_text(
        json.dumps(body, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
