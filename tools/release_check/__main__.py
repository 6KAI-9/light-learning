"""Command line: `uv run --locked python -m tools.release_check` (row 21)."""

import argparse
import sys
from pathlib import Path

from tools.release_check.check import run_check

ROOT = Path(__file__).resolve().parents[2]
NEEDED = ROOT / "app" / "screens" / "i18n" / "strings-needed.csv"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Check the packs against the frozen release.")
    parser.add_argument("--packs", type=Path, default=ROOT / "data" / "packs")
    parser.add_argument(
        "--needed",
        type=Path,
        default=NEEDED,
        help="the sentences the screens use; every one must be in each shipped language pack",
    )
    parser.add_argument("--allow-fixture", action="store_true", help="for tests only")
    args = parser.parse_args(argv)
    if not args.packs.is_dir():
        print(f"No packs folder at {args.packs}, so there is no release to check.")
        return 0
    outcome = run_check(
        args.packs, args.allow_fixture, args.needed if args.needed.is_file() else None
    )
    for warning in outcome.warnings:
        print(f"Warning: {warning}")
    for failure in outcome.failures:
        print(f"FAIL: {failure}")
    print("Release check passed." if outcome.ok else "Release check failed.")
    return 0 if outcome.ok else 1


if __name__ == "__main__":
    sys.exit(main())
