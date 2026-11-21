"""The built pack against the reviewer's hand-specified fixture pack (CONTRACTS §3, §7.2)."""

import hashlib
import json

import pytest
from pack_support import (
    DISTRICT,
    PACK_ID,
    copy_sheets,
    edit_cell,
    fixture_settings,
    load_built,
    load_fixture,
)

from tools.build_pack.__main__ import main
from tools.build_pack.build import Settings, build_pack
from tools.build_pack.report import BuildFailed

# CONTRACTS §7.2: the flagged fixture opportunities and the class that flags each one.
FLAGGED = {
    "opp_fixture_h": ["income"],
    "opp_fixture_i": ["caste"],
    "opp_fixture_j": ["disability"],
    "opp_fixture_k": ["religion_minority"],
    "opp_fixture_l": ["income"],
}


@pytest.fixture
def built(tmp_path):
    settings = fixture_settings(tmp_path, copy_sheets(tmp_path))
    return settings, build_pack(settings)


@pytest.mark.parametrize(
    "name",
    ["opportunities.json", "questions.json", "personas.json", "links.json", "faq.json"],
)
def test_row_8_a_valid_sheet_builds_the_specified_pack(built, name):
    settings, _ = built
    assert load_built(settings, name) == load_fixture(name)


def test_row_9_timing_rows_keep_their_dates_and_sources(built):
    settings, _ = built
    for opportunity in load_built(settings, "opportunities.json")["opportunities"]:
        assert opportunity["timing_rows"]
        for row in opportunity["timing_rows"]:
            assert row["source"]["url"] and row["source"]["quote"]
            assert row["source"]["date_checked"]


def test_row_11_every_opportunity_lists_documents_timing_place_and_steps(built):
    settings, _ = built
    for opportunity in load_built(settings, "opportunities.json")["opportunities"]:
        assert opportunity["documents"], opportunity["opportunity_id"]
        assert opportunity["timing_rows"], opportunity["opportunity_id"]
        assert opportunity["pathway_steps"], opportunity["opportunity_id"]
        assert opportunity["where_text_en"] and opportunity["where_type"]


def test_row_15_the_sensitive_flag_follows_the_rule_and_is_reported(built):
    settings, result = built
    opportunities = load_built(settings, "opportunities.json")["opportunities"]
    flagged = {o["opportunity_id"]: o["sensitive_reasons"] for o in opportunities if o["sensitive"]}
    assert flagged == FLAGGED
    assert all(o["sensitive_reasons"] == [] for o in opportunities if not o["sensitive"])
    assert result.sensitive_count == 5
    assert load_built(settings, "manifest.json")["sensitive_count"] == 5


def test_row_15_a_flag_in_the_sheet_cannot_be_typed_by_hand_ordinary_document_stays_clear(built):
    settings, _ = built
    by_id = {
        o["opportunity_id"]: o for o in load_built(settings, "opportunities.json")["opportunities"]
    }
    # B needs only an ordinary mark sheet, through a has_document condition.
    assert by_id["opp_fixture_b"]["sensitive"] is False


def test_the_manifest_matches_the_contract(built):
    settings, _ = built
    manifest = load_built(settings, "manifest.json")
    expected = load_fixture("manifest.json")
    for field in (
        "schema_version",
        "pack_id",
        "district",
        "version",
        "state",
        "opportunity_count",
        "sensitive_count",
        "stage_coverage",
        "excluded",
        "demo_clock",
        "has_placeholders",
        "placeholder_items",
        "fixture",
    ):
        assert manifest[field] == expected[field], field


def test_file_list_and_content_hash_are_correct(built):
    settings, _ = built
    folder = settings.out_dir / PACK_ID
    manifest = load_built(settings, "manifest.json")
    assert [item["path"] for item in manifest["files"]] == [
        "faq.json",
        "links.json",
        "opportunities.json",
        "personas.json",
        "questions.json",
    ]
    lines = ""
    for item in manifest["files"]:
        body = (folder / item["path"]).read_bytes()
        assert item["bytes"] == len(body)
        assert item["sha256"] == hashlib.sha256(body).hexdigest()
        lines += f"{item['path']}\n{item['sha256']}\n"
    assert manifest["content_hash"] == hashlib.sha256(lines.encode()).hexdigest()


def test_the_build_is_reproducible(tmp_path, built):
    settings, first = built
    second = build_pack(settings)
    assert first.content_hash == second.content_hash


def test_the_index_lists_the_built_pack(built):
    settings, result = built
    index = json.loads((settings.out_dir / "index.json").read_text(encoding="utf-8"))
    assert index["schema_version"] == 1
    assert index["language_packs"] == []
    assert index["data_packs"] == [
        {
            "pack_id": PACK_ID,
            "district": DISTRICT,
            "version": 1,
            "state": "fixture_state",
            "content_hash": result.content_hash,
            "fixture": True,
        }
    ]


def test_the_index_keeps_language_packs_already_built(tmp_path):
    settings = fixture_settings(tmp_path, copy_sheets(tmp_path))
    language = settings.out_dir / "lang-qaa-v1"
    language.mkdir(parents=True)
    manifest = {
        "pack_id": "lang-qaa-v1",
        "language": "qaa",
        "version": 1,
        "native_name": "Stub",
        "name_item": "ui.language_name",
        "speech_lang": "qaa",
        "bundled": False,
        "review_status": "machine_translated",
        "data_packs": [PACK_ID],
        "content_hash": "abc",
        "fixture": True,
    }
    (language / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
    items = {"items": [{"key": "ui.language_name", "speech": {"spoken_text": "Stub language."}}]}
    (language / "ui.json").write_text(json.dumps(items), encoding="utf-8")

    build_pack(settings)

    index = json.loads((settings.out_dir / "index.json").read_text(encoding="utf-8"))
    assert index["language_packs"][0]["pack_id"] == "lang-qaa-v1"
    assert index["language_packs"][0]["name_spoken"] == "Stub language."


def test_a_failed_build_leaves_the_previous_pack_alone(built):
    settings, result = built
    edit_cell(settings.sheets_dir, "conditions", "cond_fixture_b_doc", "source_url", "")
    with pytest.raises(BuildFailed):
        build_pack(settings)
    assert load_built(settings, "manifest.json")["content_hash"] == result.content_hash
    leftovers = [p.name for p in settings.out_dir.iterdir() if p.name.startswith(".")]
    assert leftovers == []


def test_empty_sheets_build_nothing_and_say_so(tmp_path, capsys):
    sheets = tmp_path / "empty"
    sheets.mkdir()
    (sheets / ".gitkeep").write_text("", encoding="utf-8")
    out = tmp_path / "packs"
    args = ["--sheets", str(sheets), "--out", str(out), "--pictures", str(tmp_path)]

    assert main(args) == 0

    assert "no pack was built" in capsys.readouterr().out.lower()
    assert not out.exists()


def test_a_partial_export_fails_and_names_the_missing_tab(tmp_path):
    sheets = copy_sheets(tmp_path)
    (sheets / "timing.csv").unlink()
    with pytest.raises(BuildFailed) as failure:
        build_pack(fixture_settings_without_pictures(tmp_path, sheets))
    assert any(p.tab == "timing" for p in failure.value.problems)


def fixture_settings_without_pictures(tmp_path, sheets) -> Settings:
    return Settings(
        sheets_dir=sheets,
        out_dir=tmp_path / "packs",
        pictures_dir=tmp_path / "no_pictures",
        district=DISTRICT,
        version=1,
        fixture=True,
    )


def test_row_8_the_command_prints_every_problem_in_plain_words_and_exits_1(tmp_path, capsys):
    sheets = copy_sheets(tmp_path)
    settings = fixture_settings(tmp_path, sheets)
    edit_cell(sheets, "conditions", "cond_fixture_b_doc", "source_quote", "")
    edit_cell(sheets, "timing", "tim_fixture_a_1", "opens_on", "soon")

    code = main(
        [
            "--sheets",
            str(sheets),
            "--out",
            str(settings.out_dir),
            "--pictures",
            str(settings.pictures_dir),
            "--district",
            DISTRICT,
            "--fixture",
        ]
    )

    printed = capsys.readouterr().out
    assert code == 1
    assert "conditions tab, row 5 (cond_fixture_b_doc), column source_quote" in printed
    assert "exact sentence" in printed
    assert "timing tab, row 2 (tim_fixture_a_1), column opens_on" in printed
    assert "YYYY-MM-DD" in printed


def test_row_15_the_command_reports_how_many_are_flagged(tmp_path, capsys):
    sheets = copy_sheets(tmp_path)
    settings = fixture_settings(tmp_path, sheets)
    code = main(
        [
            "--sheets",
            str(sheets),
            "--out",
            str(settings.out_dir),
            "--pictures",
            str(settings.pictures_dir),
            "--district",
            DISTRICT,
            "--fixture",
        ]
    )
    printed = capsys.readouterr().out
    assert code == 0
    assert "5 of 18" in printed
    assert "28%" in printed
