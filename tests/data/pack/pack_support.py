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


def add_columns(folder: Path, tab: str, defaults: dict[str, str]) -> None:
    """Give every row of a tab the columns it lacks (a sheet written before ADR-0042)."""
    rows = read_tab(folder, tab)
    columns = list(rows[0].keys())
    for column, value in defaults.items():
        if column not in columns:
            columns.append(column)
            for row in rows:
                row[column] = value
    write_tab(folder, tab, rows, columns)


def write_new_tab(folder: Path, tab: str, columns: list[str], rows: list[dict[str, str]]) -> None:
    write_tab(folder, tab, [{c: row.get(c, "") for c in columns} for row in rows], columns)


LINK_COLUMNS = [
    "link_id",
    "name_en",
    "description_en",
    "url",
    "geographic_scope",
    "state",
    "icon",
    "sort_order",
    "date_checked",
    "checker_1_initials",
    "checker_2_initials",
]
FAQ_COLUMNS = [
    "faq_id",
    "group",
    "sort_order",
    "question_en",
    "answer_en",
    "source_url",
    "opportunity_id",
    "date_checked",
]
FAQ_GROUPS = [
    "getting_started",
    "privacy_safety",
    "eligibility",
    "documents",
    "for_teachers",
    "for_families",
    "accessibility",
]


def link_row(name: str, **changes: str) -> dict[str, str]:
    """A valid, verified useful link on an official host (hand-written fake wording)."""
    row = {
        "link_id": f"link_{name}",
        "name_en": f"FIXTURE link {name}",
        "description_en": f"FIXTURE description of link {name}.",
        "url": f"https://{name}.gov.in/home",
        "geographic_scope": "national",
        "sort_order": "1",
        "date_checked": "2026-11-20",
        "checker_1_initials": "FX",
        "checker_2_initials": "FY",
    }
    return {**row, **changes}


def faq_row(name: str, group: str = "getting_started", **changes: str) -> dict[str, str]:
    row = {
        "faq_id": f"faq_{name}",
        "group": group,
        "sort_order": "1",
        "question_en": f"FIXTURE question {name}?",
        "answer_en": f"FIXTURE answer {name}.",
    }
    return {**row, **changes}


def add_portal_tabs(folder: Path, links=(), faq=()) -> None:
    if links:
        write_new_tab(folder, "links", LINK_COLUMNS, list(links))
    if faq:
        write_new_tab(folder, "faq", FAQ_COLUMNS, list(faq))


def full_faq(count: int = 16) -> list[dict[str, str]]:
    """`count` valid FAQ rows spread over all seven groups."""
    return [
        faq_row(f"q{chr(97 + n)}", FAQ_GROUPS[n % len(FAQ_GROUPS)], sort_order=str(n))
        for n in range(count)
    ]


def drop_columns(folder: Path, tab: str, names: list[str]) -> None:
    """Take columns out of a tab: a sheet written before ADR-0042."""
    rows = read_tab(folder, tab)
    columns = [c for c in rows[0] if c not in names]
    write_tab(folder, tab, [{c: row[c] for c in columns} for row in rows], columns)


def remove_portal_tabs(folder: Path) -> None:
    for tab in ("links", "faq"):
        (folder / f"{tab}.csv").unlink(missing_ok=True)
