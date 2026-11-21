"""Reads the exported CSV tabs. Every cell is kept as text; nothing is guessed."""

from dataclasses import dataclass
from pathlib import Path

import pandas as pd

from tools.build_pack.report import Report
from tools.build_pack.schema import COLUMNS, EXTRA_COLUMNS, OPTIONAL_COLUMNS


class SheetSet(dict):
    """The tabs by name. `adr42` is True when the sheet has the ADR-0042 columns or tabs.

    A sheet without them must build exactly as it did before ADR-0042 (same bytes, same hashes).
    """

    adr42: bool = False


Sheets = SheetSet


@dataclass(frozen=True)
class Row:
    tab: str
    number: int  # as the spreadsheet shows it: the header is row 1
    cells: dict[str, str]

    def __getitem__(self, column: str) -> str:
        return self.cells[column]

    @property
    def key(self) -> str:
        return self.cells[(COLUMNS.get(self.tab) or OPTIONAL_COLUMNS[self.tab])[0]]


def _read_tab(
    path: Path, tab: str, report: Report, seen_extras: list[str] | None = None
) -> list[Row]:
    columns_for_tab = COLUMNS.get(tab) or OPTIONAL_COLUMNS[tab]
    try:
        frame = pd.read_csv(
            path, dtype=str, keep_default_na=False, encoding="utf-8-sig", skip_blank_lines=False
        ).fillna("")
    except (pd.errors.EmptyDataError, pd.errors.ParserError, UnicodeDecodeError):
        report.fail_at(
            tab, "", "", f"{path.name} can't be read. Export this tab again as a CSV file."
        )
        return []
    missing = [column for column in columns_for_tab if column not in frame.columns]
    for column in missing:
        report.fail_at(
            tab, column, "", "this column is missing. Keep the header row exactly as the template."
        )
    extras = EXTRA_COLUMNS.get(tab, ())
    present = [column for column in extras if column in frame.columns]
    if present and seen_extras is not None:
        seen_extras.extend(present)
    if present:  # ADR-0042 columns: all or none
        for column in extras:
            if column not in present:
                report.fail_at(
                    tab,
                    column,
                    "",
                    "this column is missing. Keep the header row exactly as the template.",
                )
                missing.append(column)
    if missing:
        return []
    rows = []
    for index, record in enumerate(frame[list(columns_for_tab) + present].to_dict("records")):
        cells = {column: str(value).strip() for column, value in record.items()}
        for column in extras:
            cells.setdefault(column, "")
        if any(cells.values()):
            rows.append(Row(tab, index + 2, cells))
    return rows


def read_sheets(folder: Path, report: Report) -> Sheets | None:
    """All tabs, or None when nothing has been exported yet."""
    present = {tab for tab in COLUMNS if (folder / f"{tab}.csv").is_file()}
    if not present:
        return None
    sheets = SheetSet()
    seen_extras: list[str] = []
    for tab in COLUMNS:
        if tab not in present:
            report.fail_at(tab, "", "", f"{tab}.csv is missing. Export every tab together.")
            sheets[tab] = []
            continue
        sheets[tab] = _read_tab(folder / f"{tab}.csv", tab, report, seen_extras)
    for tab in OPTIONAL_COLUMNS:
        path = folder / f"{tab}.csv"
        sheets[tab] = _read_tab(path, tab, report) if path.is_file() else []
    sheets.adr42 = bool(seen_extras or sheets["links"] or sheets["faq"])
    return sheets
