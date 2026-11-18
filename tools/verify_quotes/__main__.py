"""Usage: uv run --locked python -m tools.verify_quotes <csv> [<csv> ...] [--output <json>]

Writes the report and exits non-zero if any quote cannot be proved.
"""

import argparse
import csv
import json
import sys
from collections.abc import Sequence
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from tools.verify_quotes.checks import Fetcher, SourceReader, verify_rows
from tools.verify_quotes.fetch import fetch_page

DEFAULT_OUTPUT = Path("data/drafts/verification.json")
IST = timezone(timedelta(hours=5, minutes=30))


def _file_failure(file: str, today: date, reason: str) -> dict:
    return {
        "file": file,
        "line": 0,
        "row_id": "",
        "url_column": "",
        "quote_column": "",
        "url": "",
        "final_url": "",
        "date_checked": today.isoformat(),
        "content_hash": "",
        "match": "",
        "result": "fail",
        "reason": reason,
    }


def _check_file(file: str, reader: SourceReader, today: date) -> list[dict]:
    try:
        with open(file, newline="", encoding="utf-8-sig") as handle:
            rows = list(csv.DictReader(handle))
    except (OSError, UnicodeDecodeError, csv.Error) as error:
        return [_file_failure(file, today, f"cannot read this file: {error}")]
    results = verify_rows(file, rows, reader, today)
    return results or [_file_failure(file, today, "nothing to check in this file")]


def main(
    argv: Sequence[str] | None = None,
    fetcher: Fetcher = fetch_page,
    today: date | None = None,
) -> int:
    parser = argparse.ArgumentParser(prog="python -m tools.verify_quotes")
    parser.add_argument("csv", nargs="+", help="data-sheet CSV files to check")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args(argv)

    checked_on = today or datetime.now(IST).date()
    reader = SourceReader(fetcher)
    checks = [result for file in args.csv for result in _check_file(file, reader, checked_on)]
    failures = [check for check in checks if check["result"] == "fail"]
    report = {
        "date_checked": checked_on.isoformat(),
        "passed": len(checks) - len(failures),
        "failed": len(failures),
        "checks": checks,
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    for check in failures:
        print(f"FAIL {check['file']}:{check['line']} {check['row_id']}: {check['reason']}")
    print(f"{report['passed']} passed, {report['failed']} failed. Report: {args.output}")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
