"""Text-to-speech providers behind one small interface (ADR-0030).

The open-source fallback slots in by implementing `SpeechProvider`. The key is read from the
environment only, is never printed and never written to a file.
"""

import os
from typing import Protocol

import httpx

API_BASE = "https://api.elevenlabs.io/v1/text-to-speech"
OUTPUT_FORMAT = "mp3_22050_32"  # mono MP3 at about 32 kbit/s
KEY_VARIABLE = "ELEVENLABS_API_KEY"


class SpeechProvider(Protocol):
    voice_id: str
    model_id: str

    def synthesize(self, text: str) -> bytes:
        """One whole sentence in, the bytes of one MP3 out."""
        ...


class RenderError(RuntimeError):
    pass


class ElevenLabsProvider:
    def __init__(
        self, api_key: str, voice_id: str, model_id: str, client: httpx.Client | None = None
    ):
        self._key = api_key
        self.voice_id = voice_id
        self.model_id = model_id
        self._client = client or httpx.Client(timeout=60.0)

    def synthesize(self, text: str) -> bytes:
        response = self._client.post(
            f"{API_BASE}/{self.voice_id}",
            params={"output_format": OUTPUT_FORMAT},
            headers={"xi-api-key": self._key, "accept": "audio/mpeg"},
            json={"text": text, "model_id": self.model_id},
        )
        if response.status_code != 200:
            raise RenderError(
                f"The speech service answered {response.status_code}. Nothing was saved for: {text}"
            )
        if not response.content:
            raise RenderError(f"The speech service sent no audio for: {text}")
        return response.content


def key_from_environment() -> str:
    key = os.environ.get(KEY_VARIABLE, "").strip()
    if not key:
        raise RenderError(
            f"Set {KEY_VARIABLE} in your terminal first. It is never read from a file."
        )
    return key
