"""Keeps fixture content out of real packs and finds placeholder text (CONTRACTS §7.1, VOI-4)."""

import re

from tools.build_pack.report import Report
from tools.build_pack.sheets import Row, Sheets

FIXTURE_MARK = re.compile(
    r"FIXTURE|fixture\.invalid|fixture_district"
    r"|\b(opp|cond|grp|doc|link|step|q|opt|tim|per|f|pic)_fixture_"
)
INITIAL_COLUMNS = ("checker_1_initials", "checker_2_initials", "worked_by_initials")
FIXTURE_INITIALS = {"FX", "FY"}
PLACEHOLDER = re.compile(r"\b(PLACEHOLDER|TBD|XXX)\b|lorem ipsum", re.IGNORECASE)
VERBATIM_COLUMNS = {"source_quote", "benefit_quote", "official_text"}


def check_no_fixture_content(sheets: Sheets, district: str, report: Report) -> None:
    if FIXTURE_MARK.search(district):
        report.fail_at("opportunities", "district", district, "this is a test district.")
    for rows in sheets.values():
        for row in rows:
            for column, value in row.cells.items():
                marked = FIXTURE_MARK.search(value) or (
                    column in INITIAL_COLUMNS and value in FIXTURE_INITIALS
                )
                if marked:
                    report.fail(
                        row,
                        column,
                        "this is test content from the fixture sheet. "
                        "Test content can't go in a real pack.",
                    )


def placeholder_items(rows: list[Row]) -> list[str]:
    """Shipped cells that still hold placeholder text. Verbatim quotes are skipped."""
    found = []
    for row in rows:
        for column, value in row.cells.items():
            if column not in VERBATIM_COLUMNS and PLACEHOLDER.search(value):
                found.append(f"{row.tab}.{row.key}.{column}")
    return found
