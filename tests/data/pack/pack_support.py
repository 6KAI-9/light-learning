"""Shared helpers for the pack-build tests: scratch copies of the reviewer's fixture sheet."""

import csv
import json
import shutil
from pathlib import Path

from tools.build_pack.build import Settings

ROOT = Path(__file__).resolve().parents[3]
SHEETS = ROOT / "tests" / "fixtures" / "sheets"
BASE = SHEETS / "base"
FIXTURE_PACK = ROOT / "tests" / "fixtures" / "packs" / "fixture_district_one-v1"
DISTRICT = "fixture_district_one"
PACK_ID = f"{DISTRICT}-v1"


def variants() -> list[dict]:
    return json.loads((SHEETS / "variants.json").read_text(encoding="utf-8"))["variants"]


def read_tab(folder: Path, tab: str) -> list[dict[str, str]]:
    with (folder / f"{tab}.csv").open(encoding="utf-8", newline="") as handle:
        return list(csv.DictReader(handle))


def write_tab(folder: Path, tab: str, rows: list[dict[str, str]], columns: list[str]) -> None:
    with (folder / f"{tab}.csv").open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=columns)
        writer.writeheader()
        writer.writerows(rows)


def copy_sheets(tmp: Path, variant: str | None = None) -> Path:
    """The base sheet, with one variant's changed tabs copied over it."""
    target = tmp / "sheets"
    shutil.copytree(BASE, target)
    if variant:
        for path in (SHEETS / "variants" / variant).glob("*.csv"):
            shutil.copy(path, target / path.name)
    return target


def edit_cell(folder: Path, tab: str, key: str, column: str, value: str) -> None:
    """Change one cell in the row whose first column equals `key`."""
    path = folder / f"{tab}.csv"
    with path.open(encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        columns = list(reader.fieldnames or [])
        rows = list(reader)
    matches = [row for row in rows if row[columns[0]] == key]
    assert matches, f"no {tab} row {key}"
    matches[0][column] = value
    write_tab(folder, tab, rows, columns)


def add_row(folder: Path, tab: str, copy_of: str, changes: dict[str, str]) -> None:
    """Append a copy of the row whose first column equals `copy_of`, with some cells changed."""
    path = folder / f"{tab}.csv"
    with path.open(encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        columns = list(reader.fieldnames or [])
        rows = list(reader)
    source = next(row for row in rows if row[columns[0]] == copy_of)
    rows.append({**source, **changes})
    write_tab(folder, tab, rows, columns)


def make_pictures(sheets: Path, tmp: Path) -> Path:
    """One small SVG for every picture the sheet names."""
    folder = tmp / "pictures"
    folder.mkdir(exist_ok=True)
    for tab in ("questions", "question_options"):
        for row in read_tab(sheets, tab):
            (folder / f"{row['picture_id']}.svg").write_text("<svg/>", encoding="utf-8")
    return folder


def fixture_settings(tmp: Path, sheets: Path) -> Settings:
    return Settings(
        sheets_dir=sheets,
        out_dir=tmp / "packs",
        pictures_dir=make_pictures(sheets, tmp),
        district=DISTRICT,
        version=1,
        fixture=True,
    )


def to_real_looking_sheet(tmp: Path) -> Path:
    """The base sheet with every fixture marking replaced, to exercise a non-fixture build.

    It stays in a scratch folder and is never shipped.
    """
    target = tmp / "real_sheets"
    target.mkdir()
    for path in BASE.glob("*.csv"):
        text = path.read_text(encoding="utf-8")
        text = text.replace("https://fixture.invalid/", "https://scholarships.gov.in/")
        text = text.replace("FIXTURE", "SAMPLE").replace("fixture", "sample")
        text = text.replace(",FX,FY", ",AB,CD").replace(",FX,", ",AB,")
        (target / path.name).write_text(text, encoding="utf-8")
    return target


def real_settings(tmp: Path, sheets: Path) -> Settings:
    return Settings(
        sheets_dir=sheets,
        out_dir=tmp / "packs",
        pictures_dir=make_pictures(sheets, tmp),
        district="sample_district_one",
        version=1,
        fixture=False,
    )


def load_built(settings: Settings, name: str) -> dict:
    pack = settings.out_dir / f"{settings.district}-v{settings.version}"
    return json.loads((pack / name).read_text(encoding="utf-8"))


def load_fixture(name: str) -> dict:
    return json.loads((FIXTURE_PACK / name).read_text(encoding="utf-8"))
