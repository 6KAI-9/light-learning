"""Command line: `uv run --locked python -m tools.build_pack`. Prints for the data team."""

import argparse
import json
import re
import sys
from pathlib import Path

from tools.build_pack.build import BuildResult, Settings, build_pack
from tools.build_pack.report import BuildFailed

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_OUT = ROOT / "data" / "packs"


def _arguments(argv: list[str] | None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Build a data pack from the exported sheet.")
    parser.add_argument("--sheets", type=Path, default=ROOT / "data" / "sheets")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    parser.add_argument("--pictures", type=Path, default=ROOT / "app" / "public" / "pictures")
    parser.add_argument("--district", default="guntur")
    parser.add_argument(
        "--version",
        type=int,
        default=None,
        help="pack version; default is the newest already in --out (rebuilt in place), else 1",
    )
    parser.add_argument("--languages", default="en,hi", help="language codes to build, or none")
    parser.add_argument(
        "--drafts", type=Path, default=ROOT / "tools" / "draft_translations" / "drafts"
    )
    parser.add_argument(
        "--state",
        default="",
        help="the district's state, if the sheet's state-level opportunities don't name it",
    )
    parser.add_argument("--fixture", action="store_true", help="mark the pack as test content")
    return parser.parse_args(argv)


def newest_version(out_dir: Path, district: str) -> int:
    """The highest `<district>-v<n>` already built in out_dir, or 1 when there is none."""
    found = [
        int(match.group(1))
        for folder in out_dir.glob(f"{district}-v*")
        if (match := re.fullmatch(rf"{re.escape(district)}-v(\d+)", folder.name))
    ]
    return max(found, default=1)


def _app_version() -> str:
    """The app version the release is frozen for, from package.json (preflight compares it)."""
    return json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]


def _codes(text: str) -> tuple[str, ...]:
    return tuple(code for code in text.split(",") if code and code != "none")


def _print_result(result: BuildResult) -> None:
    print(f"Built {result.pack_id}: {result.opportunity_count} verified opportunities.")
    print(f"Content hash: {result.content_hash}")
    share = round(result.sensitive_share * 100)
    print(
        f"Sensitive flag: {result.sensitive_count} of {result.opportunity_count} "
        f"opportunities ({share}%)."
    )
    coverage = ", ".join(f"{stage} {count}" for stage, count in result.stage_coverage.items())
    print(f"Stage coverage: {coverage}.")
    if result.excluded:
        print(f"Left out, {len(result.excluded)} opportunities (fewer rather than wrong):")
        for item in result.excluded:
            print(f"  {item['opportunity_id']}: {item['reason']}")
    if result.dropped_links:
        print(f"Left out, {len(result.dropped_links)} links:")
        for item in result.dropped_links:
            print(f"  {item['link_id']}: {item['reason']}")
    for pack_id in result.language_packs:
        print(f"Built language pack {pack_id}.")
    for warning in result.warnings:
        print(f"Warning: {warning}")
    print("Next: `make pack` runs every test persona through the engine.")


def main(argv: list[str] | None = None) -> int:
    args = _arguments(argv)
    if args.fixture and args.out.resolve() == DEFAULT_OUT.resolve():
        print("A fixture build never goes in data/packs. Choose another folder with --out.")
        return 1
    settings = Settings(
        sheets_dir=args.sheets,
        out_dir=args.out,
        pictures_dir=args.pictures,
        district=args.district,
        version=args.version or newest_version(args.out, args.district),
        fixture=args.fixture,
        state=args.state,
        languages=_codes(args.languages),
        drafts_dir=args.drafts,
        app_version=_app_version(),
    )
    try:
        result = build_pack(settings)
    except BuildFailed as failure:
        print(f"The pack was not built. {len(failure.problems)} things to fix in the sheet:")
        for problem in failure.problems:
            print(f"  {problem}")
        return 1
    if not result.built:
        print(f"No sheets found in {args.sheets}, so no pack was built. No data was invented.")
        return 0
    _print_result(result)
    return 0


if __name__ == "__main__":
    sys.exit(main())
