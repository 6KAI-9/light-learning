"""Row 26 (LNG-1, LNG-3): a second district and a stub language need no code change.

Everything here is marked FIXTURE, is built in a scratch folder and is never shipped.
"""

import csv
import json
from dataclasses import replace

from pack_support import DISTRICT, copy_sheets, fixture_settings

from tools.build_pack.build import build_pack
from tools.completeness_report.__main__ import build_report
from tools.draft_translations.build import write_drafts
from tools.draft_translations.sources import from_data_pack, from_strings_tab
from tools.draft_translations.translate import StubTranslator

SECOND = "fixture_district_two"
STRINGS = [
    ("ui.language_name", "ui", "English", "", ""),
    ("ui.next", "ui", "Next", "", ""),
    (
        "cond.cond_fixture_d_age.step",
        "gap_step",
        "You can apply when you turn old enough, in {months} months.",
        "months",
        "You can apply when you turn old enough.",
    ),
]


def _second_district_sheets(tmp_path):
    """The base sheet with every opportunity moved to the second fixture district."""
    sheets = copy_sheets(tmp_path / "two")
    path = sheets / "opportunities.csv"
    text = path.read_text(encoding="utf-8").replace(DISTRICT, SECOND)
    path.write_text(text, encoding="utf-8")
    return sheets


def _strings(sheets):
    with (sheets / "strings.csv").open("w", encoding="utf-8", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow(["key", "category", "text_en", "slots", "spoken_without_numbers_en"])
        writer.writerows(STRINGS)


def _build_both(tmp_path, languages, drafts=None):
    one = fixture_settings(tmp_path, copy_sheets(tmp_path))
    _strings(one.sheets_dir)
    one = replace(one, languages=languages, drafts_dir=drafts)
    build_pack(one)
    sheets = _second_district_sheets(tmp_path)
    _strings(sheets)
    two = replace(
        fixture_settings(tmp_path / "two", sheets),
        out_dir=one.out_dir,
        district=SECOND,
        languages=languages,
        drafts_dir=drafts,
    )
    build_pack(two)
    return one.out_dir


def test_row_26_a_second_district_pack_builds_beside_the_first_with_no_code_change(tmp_path):
    packs = _build_both(tmp_path, ())
    index = json.loads((packs / "index.json").read_text(encoding="utf-8"))
    assert [p["district"] for p in index["data_packs"]] == [DISTRICT, SECOND]
    assert all(p["fixture"] for p in index["data_packs"])
    second = json.loads((packs / f"{SECOND}-v1" / "opportunities.json").read_text("utf-8"))
    assert {o["district"] for o in second["opportunities"] if o["district"]} == {SECOND}


def test_row_26_one_language_pack_serves_both_districts(tmp_path):
    packs = _build_both(tmp_path, ("en",))
    folder = packs / "lang-en-v1"
    manifest = json.loads((folder / "manifest.json").read_text(encoding="utf-8"))
    assert manifest["data_packs"] == [f"{DISTRICT}-v1", f"{SECOND}-v1"]
    for district in (DISTRICT, SECOND):
        assert (folder / f"district-{district}.json").is_file()
    assert {f["path"] for f in manifest["files"]} == {
        "ui.json",
        f"district-{DISTRICT}.json",
        f"district-{SECOND}.json",
    }
    assert manifest["completeness"]["total"] == len(
        [
            i
            for f in manifest["files"]
            for i in json.loads((folder / f["path"]).read_text("utf-8"))["items"]
        ]
    )


def test_row_26_a_stub_language_builds_from_drafts_and_is_never_reviewed(tmp_path):
    drafts = tmp_path / "drafts"
    sheets = copy_sheets(tmp_path / "src")
    _strings(sheets)
    strings = {**from_data_pack_for(tmp_path), **from_strings_tab(sheets / "strings.csv")}
    write_drafts(strings, "qaa", StubTranslator(), drafts)
    packs = _build_both(tmp_path, ("en", "qaa"), drafts)
    manifest = json.loads((packs / "lang-qaa-v1" / "manifest.json").read_text(encoding="utf-8"))
    assert manifest["review_status"] == "machine_translated"
    assert manifest["completeness"]["reviewed"] == 0
    assert manifest["bundled"] is False and manifest["fixture"] is True
    index = json.loads((packs / "index.json").read_text(encoding="utf-8"))
    assert {p["language"] for p in index["language_packs"]} == {"en", "qaa"}


def from_data_pack_for(tmp_path):
    settings = fixture_settings(tmp_path / "pre", copy_sheets(tmp_path / "pre"))
    build_pack(settings)
    return from_data_pack(settings.out_dir / f"{DISTRICT}-v1")


def test_row_26_every_extension_language_pack_passes_the_completeness_report(tmp_path):
    packs = _build_both(tmp_path, ("en",))
    for language in build_report(packs)["languages"]:
        assert language["problems"] == []
