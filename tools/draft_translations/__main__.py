"""Command line: `uv run --locked python -m tools.draft_translations <lang-code>` (AI-1, LNG-4)."""

import argparse
import re
import sys
from pathlib import Path

from tools.draft_translations.build import LABEL, write_drafts
from tools.draft_translations.sources import from_data_pack, from_strings_tab
from tools.draft_translations.translate import SlotsChanged, StubTranslator

ROOT = Path(__file__).resolve().parents[2]
CODE = re.compile(r"^[a-z]{2,3}(-[A-Za-z0-9]+)?$")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Draft a language pack for a person to review.")
    parser.add_argument("language", help="a language code such as hi or te")
    parser.add_argument("--pack", type=Path, help="the built data pack folder to read")
    parser.add_argument("--strings", type=Path, default=ROOT / "data" / "sheets" / "strings.csv")
    parser.add_argument("--out", type=Path, default=Path(__file__).resolve().parent / "drafts")
    parser.add_argument("--translator", choices=["stub"], default="stub")
    args = parser.parse_args(argv)
    if not CODE.match(args.language):
        print(f"{args.language!r} is not a language code. Use a code such as hi or te.")
        return 1
    strings = from_strings_tab(args.strings)
    if args.pack:
        strings = {**from_data_pack(args.pack), **strings}
    if not strings:
        print("No English sentences found. Build a pack and pass it with --pack. Nothing drafted.")
        return 0
    try:
        folder = write_drafts(strings, args.language, StubTranslator(), args.out)
    except SlotsChanged as failure:
        print(f"The draft was not written. {failure}")
        return 1
    print(f"Wrote {len(strings)} drafts to {folder}. {LABEL}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
