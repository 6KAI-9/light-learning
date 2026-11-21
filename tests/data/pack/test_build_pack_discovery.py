"""ADR-0042: the seven categories, streams, PwD and the build-set filter flags (rows 53, 55)."""

import json
from dataclasses import replace

import pytest
from pack_support import (
    add_columns,
    add_row,
    copy_sheets,
    drop_columns,
    edit_cell,
    fixture_settings,
    load_built,
    remove_portal_tabs,
)

from tools.build_pack.__main__ import main
from tools.build_pack.build import build_pack
from tools.build_pack.report import BuildFailed

NEW_COLUMNS = {
    "streams": "",
    "streams_source_url": "",
    "streams_quote": "",
    "pwd_relevant": "no",
}


def sheet_with_columns(tmp_path):
    sheets = copy_sheets(tmp_path)
    add_columns(sheets, "opportunities", NEW_COLUMNS)
    return sheets


def built_opportunities(tmp_path, *edits):
    sheets = sheet_with_columns(tmp_path)
    for tab, key, column, value in edits:
        edit_cell(sheets, tab, key, column, value)
    settings = fixture_settings(tmp_path, sheets)
    build_pack(settings)
    items = load_built(settings, "opportunities.json")["opportunities"]
    return {item["opportunity_id"]: item for item in items}


def problems_after(tmp_path, *edits):
    sheets = sheet_with_columns(tmp_path)
    for tab, key, column, value in edits:
        edit_cell(sheets, tab, key, column, value)
    with pytest.raises(BuildFailed) as failure:
        build_pack(fixture_settings(tmp_path, sheets))
    return {(p.tab, p.column, p.row_id) for p in failure.value.problems}


# Row 53: every opportunity has exactly one of the closed list of types.


@pytest.mark.parametrize("kind", ["free_course", "certification"])
def test_row_53_the_two_new_types_are_accepted(tmp_path, kind):
    built = built_opportunities(tmp_path, ("opportunities", "opp_fixture_a", "type", kind))
    assert built["opp_fixture_a"]["type"] == kind


def test_row_53_a_missing_type_fails_the_build(tmp_path):
    found = problems_after(tmp_path, ("opportunities", "opp_fixture_a", "type", ""))
    assert ("opportunities", "type", "opp_fixture_a") in found


def test_row_53_an_unknown_type_fails_and_names_the_choices(tmp_path):
    sheets = sheet_with_columns(tmp_path)
    edit_cell(sheets, "opportunities", "opp_fixture_a", "type", "course")
    with pytest.raises(BuildFailed) as failure:
        build_pack(fixture_settings(tmp_path, sheets))
    message = next(str(p) for p in failure.value.problems if p.column == "type")
    assert "free_course" in message and "certification" in message


def test_row_53_an_interest_tag_may_be_a_new_type(tmp_path):
    sheets = sheet_with_columns(tmp_path)
    option = "opt_fixture_interest_wiring"
    edit_cell(sheets, "question_options", option, "interest_tags", "free_course|certification")
    build_pack(fixture_settings(tmp_path, sheets))


# Row 55: streams, PwD, and the flags the app filters on.


def test_row_55_streams_are_blank_for_any_stream_and_listed_otherwise(tmp_path):
    built = built_opportunities(
        tmp_path,
        ("opportunities", "opp_fixture_b", "streams", "science|technical"),
        ("opportunities", "opp_fixture_b", "streams_source_url", "https://fixture.invalid/s"),
        ("opportunities", "opp_fixture_b", "streams_quote", "FIXTURE QUOTE: science students."),
    )
    assert built["opp_fixture_b"]["streams"] == ["science", "technical"]
    assert built["opp_fixture_a"]["streams"] == []
    assert "streams_quote" not in built["opp_fixture_b"]


def test_row_55_streams_need_their_own_source_and_quote(tmp_path):
    found = problems_after(tmp_path, ("opportunities", "opp_fixture_b", "streams", "commerce"))
    assert ("opportunities", "streams_source_url", "opp_fixture_b") in found
    assert ("opportunities", "streams_quote", "opp_fixture_b") in found


def test_row_55_an_unknown_stream_fails(tmp_path):
    found = problems_after(
        tmp_path,
        ("opportunities", "opp_fixture_b", "streams", "sports"),
        ("opportunities", "opp_fixture_b", "streams_source_url", "https://fixture.invalid/s"),
        ("opportunities", "opp_fixture_b", "streams_quote", "FIXTURE QUOTE: x."),
    )
    assert ("opportunities", "streams", "opp_fixture_b") in found


def test_row_55_pwd_relevant_needs_a_condition_on_a_disability_question(tmp_path):
    found = problems_after(tmp_path, ("opportunities", "opp_fixture_a", "pwd_relevant", "yes"))
    assert ("opportunities", "pwd_relevant", "opp_fixture_a") in found


def test_row_55_pwd_relevant_is_set_when_a_disability_condition_exists(tmp_path):
    built = built_opportunities(tmp_path, ("opportunities", "opp_fixture_j", "pwd_relevant", "yes"))
    assert built["opp_fixture_j"]["pwd_relevant"] is True
    assert built["opp_fixture_a"]["pwd_relevant"] is False


def test_row_55_pwd_relevant_must_be_yes_or_no(tmp_path):
    found = problems_after(tmp_path, ("opportunities", "opp_fixture_j", "pwd_relevant", "maybe"))
    assert ("opportunities", "pwd_relevant", "opp_fixture_j") in found


def test_row_55_a_sheet_with_some_but_not_all_new_columns_names_the_missing_one(tmp_path):
    sheets = copy_sheets(tmp_path)
    drop_columns(sheets, "opportunities", list(NEW_COLUMNS))
    add_columns(sheets, "opportunities", {"streams": ""})
    with pytest.raises(BuildFailed) as failure:
        build_pack(fixture_settings(tmp_path, sheets))
    assert ("opportunities", "pwd_relevant") in {(p.tab, p.column) for p in failure.value.problems}


def test_row_55_an_older_sheet_without_the_new_columns_still_builds_without_the_new_fields(
    tmp_path,
):
    sheets = copy_sheets(tmp_path)
    drop_columns(sheets, "opportunities", list(NEW_COLUMNS))
    remove_portal_tabs(sheets)
    settings = fixture_settings(tmp_path, sheets)
    build_pack(settings)
    for item in load_built(settings, "opportunities.json")["opportunities"]:
        assert "streams" not in item and "pwd_relevant" not in item


def test_row_55_girls_only_is_true_when_every_alternative_lets_only_girls_through(tmp_path):
    built = built_opportunities(
        tmp_path, ("conditions", "cond_fixture_f_gender", "value", "female")
    )
    assert built["opp_fixture_f"]["girls_only"] is True
    assert built["opp_fixture_a"]["girls_only"] is False


def test_row_55_girls_only_is_false_for_boys_and_for_not_only_girls(tmp_path):
    boys = built_opportunities(tmp_path / "boys")
    assert boys["opp_fixture_f"]["girls_only"] is False
    # "not male" also lets the third option through, so it is not girls only.
    not_male = built_opportunities(
        tmp_path / "neq",
        ("conditions", "cond_fixture_f_gender", "operator", "neq"),
    )
    assert not_male["opp_fixture_f"]["girls_only"] is False
    either = built_opportunities(
        tmp_path / "in",
        ("conditions", "cond_fixture_f_gender", "operator", "in"),
        ("conditions", "cond_fixture_f_gender", "value", "female|male"),
    )
    assert either["opp_fixture_f"]["girls_only"] is False


def test_row_55_girls_only_ignores_a_group_that_has_another_alternative(tmp_path):
    # Group grp_fixture_n_route is "gender OR skills": a boy with the skill still passes.
    built = built_opportunities(
        tmp_path, ("conditions", "cond_fixture_n_gender", "value", "female")
    )
    assert built["opp_fixture_n"]["girls_only"] is False


def test_row_55_exam_needed_for_an_entrance_exam_or_an_exam_fix(tmp_path):
    built = built_opportunities(tmp_path)
    by_type = {i["opportunity_id"]: i["type"] for i in built.values()}
    exams = {k for k, v in by_type.items() if v == "entrance_exam"}
    assert exams and all(built[k]["exam_needed"] for k in exams)
    fixed = built_opportunities(
        tmp_path / "fix", ("conditions", "cond_fixture_o_bank", "fix_type", "exam")
    )
    assert fixed["opp_fixture_o"]["exam_needed"] is True
    assert built["opp_fixture_o"]["exam_needed"] is False


# Manifest and index `state` (CONTRACTS §3.1).


def test_row_55_the_manifest_and_index_carry_the_state(tmp_path):
    sheets = sheet_with_columns(tmp_path)
    settings = fixture_settings(tmp_path, sheets)
    build_pack(settings)
    assert load_built(settings, "manifest.json")["state"] == "fixture_state"
    index = json.loads((settings.out_dir / "index.json").read_text(encoding="utf-8"))
    assert index["data_packs"][0]["state"] == "fixture_state"


def test_row_55_a_state_written_with_spaces_and_capitals_becomes_a_code(tmp_path):
    sheets = sheet_with_columns(tmp_path)
    edit_cell(sheets, "opportunities", "opp_fixture_c", "state", "Andhra Pradesh")
    settings = fixture_settings(tmp_path, sheets)
    build_pack(settings)
    assert load_built(settings, "manifest.json")["state"] == "andhra_pradesh"


def test_row_55_a_pack_with_no_state_or_two_states_fails_unless_told(tmp_path):
    none = sheet_with_columns(tmp_path / "none")
    edit_cell(none, "opportunities", "opp_fixture_c", "geographic_scope", "national")
    edit_cell(none, "opportunities", "opp_fixture_c", "state", "")
    with pytest.raises(BuildFailed) as failure:
        build_pack(fixture_settings(tmp_path / "none", none))
    assert any(p.column == "state" for p in failure.value.problems)

    told = replace(fixture_settings(tmp_path / "none", none), state="Andhra Pradesh")
    build_pack(told)
    assert load_built(told, "manifest.json")["state"] == "andhra_pradesh"

    two = sheet_with_columns(tmp_path / "two")
    add_row(two, "opportunities", "opp_fixture_c", {"opportunity_id": "opp_fixture_c2"})
    edit_cell(two, "opportunities", "opp_fixture_c2", "state", "other_state")
    with pytest.raises(BuildFailed) as failure:
        build_pack(fixture_settings(tmp_path / "two", two))
    assert any("more than one state" in str(p) for p in failure.value.problems)


def test_row_55_the_command_line_takes_a_state(tmp_path, capsys):
    sheets = sheet_with_columns(tmp_path)
    edit_cell(sheets, "opportunities", "opp_fixture_c", "state", "")
    edit_cell(sheets, "opportunities", "opp_fixture_c", "geographic_scope", "national")
    pictures = fixture_settings(tmp_path, sheets).pictures_dir
    out = tmp_path / "cli"
    args = ["--sheets", str(sheets), "--out", str(out), "--pictures", str(pictures)]
    args += ["--district", "fixture_district_one", "--fixture", "--languages", "none"]
    assert main(args) == 1
    assert "--state" in capsys.readouterr().out
    assert main([*args, "--state", "fixture_state"]) == 0
