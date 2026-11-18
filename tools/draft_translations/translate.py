"""Translators. A new language needs no code change, only a code (AI-1, LNG-4)."""

import re
from typing import Protocol

SLOT = re.compile(r"\{[a-z_]+\}")


class Translator(Protocol):
    name: str

    def translate(self, texts: list[str], language: str) -> list[str]: ...


class StubTranslator:
    """Makes no network call. It marks each sentence so nobody mistakes it for a translation."""

    name = "stub"

    def translate(self, texts: list[str], language: str) -> list[str]:
        return [f"[{language} stub draft] {text}" for text in texts]


class SlotsChanged(ValueError):
    pass


def check_slots(source: str, draft: str) -> None:
    """A draft must keep every {slot} of its English sentence, no more and no fewer."""
    if sorted(SLOT.findall(source)) != sorted(SLOT.findall(draft)):
        raise SlotsChanged(f"The draft changed the slots of: {source}")
