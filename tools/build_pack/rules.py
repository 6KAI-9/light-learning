"""Small cell checks shared by every tab. Each one words its own message for the data team."""

import re
from collections import Counter
from collections.abc import Collection, Iterable
from datetime import date
from urllib.parse import urlsplit

from tools.build_pack.report import Report
from tools.build_pack.sheets import Row

HELP = {
    "source_url": "add the address of the official page this row comes from.",
    "source_quote": "paste the exact sentence from the official page.",
    "date_checked": "add the date you checked the source, written YYYY-MM-DD.",
    "fix_type": "choose how a failed condition can be fixed.",
    "fix_step_en": "write one plain sentence telling the student how to fix this.",
    "name_en": "add the English name.",
    "where_text_en": "say where the student goes to apply.",
}
NUMBER = re.compile(r"-?\d+(\.\d+)?")
WHOLE = re.compile(r"-?\d+")
DATE = re.compile(r"\d{4}-\d{2}-\d{2}")
MONTH = re.compile(r"\d{4}-(0[1-9]|1[0-2])")


def split_list(text: str) -> list[str]:
    return [part for part in text.split("|") if part]


def to_number(text: str) -> int | float:
    return int(text) if WHOLE.fullmatch(text) else float(text)


def parse_date(text: str) -> date | None:
    if not DATE.fullmatch(text):
        return None
    try:
        return date.fromisoformat(text)
    except ValueError:
        return None


def is_verified(row: Row) -> bool:
    """Two different people have initialled the row (DAT-1)."""
    first, second = row["checker_1_initials"], row["checker_2_initials"]
    return bool(first and second and first.casefold() != second.casefold())


def require(report: Report, row: Row, *columns: str) -> None:
    for column in columns:
        if not row[column]:
            report.fail(row, column, f"this cell is empty. {_help(column)}")


def _help(column: str) -> str:
    text = HELP.get(column, "This row needs a value here.")
    return text[0].upper() + text[1:]


def check_allowed(report: Report, row: Row, column: str, allowed: Collection[str]) -> None:
    value = row[column]
    if value and value not in allowed:
        choices = ", ".join(sorted(allowed))
        report.fail(row, column, f'"{value}" is not allowed here. Choose one of: {choices}.')


def check_list(report: Report, row: Row, column: str, allowed: Collection[str]) -> None:
    for value in split_list(row[column]):
        if value not in allowed:
            choices = ", ".join(sorted(allowed))
            report.fail(row, column, f'"{value}" is not allowed here. Choose from: {choices}.')


def check_id(report: Report, row: Row, column: str, prefix: str) -> None:
    value = row[column]
    if value and not re.fullmatch(prefix + r"[a-z0-9_]+", value):
        report.fail(
            row,
            column,
            f'"{value}" is not a valid ID. It must start with {prefix} and use only '
            "lowercase letters, digits and underscores.",
        )


def check_unique(report: Report, rows: Iterable[Row], column: str) -> None:
    rows = list(rows)
    counts = Counter(row[column] for row in rows if row[column])
    for row in rows:
        if counts[row[column]] > 1:
            report.fail(row, column, f'"{row[column]}" is used on more than one row.')


def check_known(
    report: Report, row: Row, column: str, known: Collection[str], where: str
) -> None:
    value = row[column]
    if value and value not in known:
        report.fail(row, column, f'"{value}" does not exist in {where}. Check the spelling.')


def check_date(report: Report, row: Row, column: str) -> date | None:
    value = row[column]
    if not value:
        return None
    parsed = parse_date(value)
    if parsed is None:
        report.fail(
            row, column, f'"{value}" is not a real date. Write it as YYYY-MM-DD, like 2026-11-23.'
        )
    return parsed


def check_url(report: Report, row: Row, column: str) -> None:
    value = row[column]
    if not value:
        return
    parts = urlsplit(value)
    if parts.scheme not in ("http", "https") or not parts.netloc:
        report.fail(row, column, f'"{value}" is not a web address. Paste the full https:// link.')


def check_whole(report: Report, row: Row, column: str) -> None:
    value = row[column]
    if value and not WHOLE.fullmatch(value):
        report.fail(row, column, f'"{value}" must be a whole number.')


def check_number(report: Report, row: Row, column: str) -> None:
    value = row[column]
    if value and not NUMBER.fullmatch(value):
        report.fail(row, column, f'"{value}" must be a number, written in digits.')


def check_evidence(report: Report, row: Row) -> None:
    """Every sourced row needs its URL, exact quote and date. Initials are judged separately."""
    require(report, row, "source_url", "source_quote", "date_checked")
    check_url(report, row, "source_url")
    check_date(report, row, "date_checked")
