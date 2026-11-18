"""Reads the exported CSV tabs. Every cell is kept as text; nothing is guessed."""

from dataclasses import dataclass
from pathlib import Path

import pandas as pd

from tools.build_pack.report import Report
from tools.build_pack.schema import COLUMNS, OPTIONAL_COLUMNS

Sheets = dict[str, list["Row"]]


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


def _read_tab(path: Path, tab: str, report: Report) -> list[Row]:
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
    if missing:
        return []
    rows = []
    for index, record in enumerate(frame[list(columns_for_tab)].to_dict("records")):
        cells = {column: str(value).strip() for column, value in record.items()}
        if any(cells.values()):
            rows.append(Row(tab, index + 2, cells))
    return rows


def read_sheets(folder: Path, report: Report) -> Sheets | None:
    """All tabs, or None when nothing has been exported yet."""
    present = {tab for tab in COLUMNS if (folder / f"{tab}.csv").is_file()}
    if not present:
        return None
    sheets: Sheets = {}
    for tab in COLUMNS:
        if tab not in present:
            report.fail_at(tab, "", "", f"{tab}.csv is missing. Export every tab together.")
            sheets[tab] = []
            continue
        sheets[tab] = _read_tab(folder / f"{tab}.csv", tab, report)
    for tab in OPTIONAL_COLUMNS:
        path = folder / f"{tab}.csv"
        sheets[tab] = _read_tab(path, tab, report) if path.is_file() else []
    return sheets
