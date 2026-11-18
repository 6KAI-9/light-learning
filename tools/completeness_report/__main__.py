"""Command line: `uv run --locked python -m tools.completeness_report` (LNG-2, row 20)."""

import argparse
import json
import sys
from pathlib import Path

from tools.completeness_report.check import summarise

ROOT = Path(__file__).resolve().parents[2]


def _items(folder: Path) -> list[dict]:
    items = []
    for path in sorted(folder.glob("*.json")):
        if path.name == "manifest.json":
            continue
        items += json.loads(path.read_text(encoding="utf-8"))["items"]
    return items


def build_report(packs_dir: Path) -> dict:
    languages = []
    for folder in sorted(packs_dir.glob("lang-*")):
        manifest_path = folder / "manifest.json"
        if manifest_path.is_file():
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            languages.append(summarise(manifest, _items(folder), folder))
    return {"schema_version": 1, "languages": languages}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Report each language pack's completeness.")
    parser.add_argument("--packs", type=Path, default=ROOT / "data" / "packs")
    parser.add_argument("--out", type=Path, default=ROOT / "metrics" / "languages.json")
    args = parser.parse_args(argv)
    report = build_report(args.packs)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    failed = 0
    for language in report["languages"]:
        totals = language["totals"]
        print(
            f"{language['pack_id']}: {totals['total']} items, {totals['with_voice_route']} with a "
            f"voice route, {totals['reviewed']} reviewed ({language['review_status']})."
        )
        for problem in language["problems"]:
            print(f"  {problem['key']}: {problem['message']}")
        failed += len(language["problems"])
    if not report["languages"]:
        print(f"No language packs in {args.packs}, so the report is empty.")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
