"""Sheet rules from CONTRACTS §2 that the reviewer's variants don't reach."""

import pytest
from pack_support import (
    add_row,
    copy_sheets,
    edit_cell,
    fixture_settings,
    load_built,
    real_settings,
    to_real_looking_sheet,
)

from tools.build_pack.__main__ import main
from tools.build_pack.build import build_pack
from tools.build_pack.report import BuildFailed

COND_MARKS = "cond_fixture_a_marks"  # number, gte, on f_fixture_marks
COND_STAGE = "cond_fixture_a_stage"  # choice, in, on f_education_stage
COND_DOC = "cond_fixture_b_doc"  # document, has_document
WINDOW = "tim_fixture_a_1"  # announced_window


def problems_after(tmp_path, *edits, add=()):
    sheets = copy_sheets(tmp_path)
    for tab, key, column, value in edits:
        edit_cell(sheets, tab, key, column, value)
    for tab, copy_of, changes in add:
        add_row(sheets, tab, copy_of, changes)
    with pytest.raises(BuildFailed) as failure:
        build_pack(fixture_settings(tmp_path, sheets))
    return {(p.tab, p.column, p.row_id) for p in failure.value.problems}


def builds_after(tmp_path, *edits):
    sheets = copy_sheets(tmp_path)
    for tab, key, column, value in edits:
        edit_cell(sheets, tab, key, column, value)
    settings = fixture_settings(tmp_path, sheets)
    return settings, build_pack(settings)


# Row 9: timing rules (CONTRACTS §2.2.5, TIM-2).


def test_row_9_a_window_with_no_dates_fails(tmp_path):
    found = problems_after(
        tmp_path, ("timing", WINDOW, "opens_on", ""), ("timing", WINDOW, "closes_on", "")
    )
    assert ("timing", "opens_on", WINDOW) in found


def test_row_9_a_window_that_closes_before_it_opens_fails(tmp_path):
    found = problems_after(tmp_path, ("timing", WINDOW, "closes_on", "2026-01-01"))
    assert ("timing", "closes_on", WINDOW) in found


def test_row_9_an_impossible_calendar_date_fails(tmp_path):
    found = problems_after(tmp_path, ("timing", WINDOW, "opens_on", "2026-02-30"))
    assert ("timing", "opens_on", WINDOW) in found


def test_row_9_a_rolling_row_with_a_date_fails(tmp_path):
    found = problems_after(
        tmp_path,
        ("timing", WINDOW, "timing_kind", "rolling"),
        ("timing", WINDOW, "closes_on", ""),
    )
    assert ("timing", "opens_on", WINDOW) in found


def test_row_9_a_listed_open_row_with_a_date_fails(tmp_path):
    found = problems_after(
        tmp_path,
        ("timing", WINDOW, "timing_kind", "listed_open"),
        ("timing", WINDOW, "opens_on", ""),
    )
    assert ("timing", "closes_on", WINDOW) in found


def test_row_9_last_cycle_needs_an_opening_date(tmp_path):
    found = problems_after(
        tmp_path,
        ("timing", WINDOW, "timing_kind", "last_cycle"),
        ("timing", WINDOW, "opens_on", ""),
        ("timing", WINDOW, "closes_on", "2026-01-01"),
    )
    assert ("timing", "opens_on", WINDOW) in found


def test_row_9_last_cycle_after_the_demo_date_cannot_pass_as_last_cycle(tmp_path):
    found = problems_after(
        tmp_path,
        ("timing", WINDOW, "timing_kind", "last_cycle"),
        ("timing", WINDOW, "opens_on", "2026-11-23"),
        ("timing", WINDOW, "closes_on", ""),
    )
    assert ("timing", "opens_on", WINDOW) in found


def test_row_9_rolling_cannot_be_combined_with_another_row(tmp_path):
    found = problems_after(
        tmp_path,
        add=[
            (
                "timing",
                "tim_fixture_c_1",
                {
                    "timing_id": "tim_fixture_c_2",
                    "timing_kind": "last_cycle",
                    "opens_on": "2025-01-01",
                    "closes_on": "",
                },
            )
        ],
    )
    assert ("timing", "timing_kind", "tim_fixture_c_1") in found


def test_row_9_listed_open_cannot_be_combined_with_a_window(tmp_path):
    found = problems_after(
        tmp_path,
        add=[
            (
                "timing",
                "tim_fixture_g_1",
                {
                    "timing_id": "tim_fixture_g_2",
                    "timing_kind": "announced_window",
                    "opens_on": "2026-11-01",
                    "closes_on": "",
                },
            )
        ],
    )
    assert ("timing", "timing_kind", "tim_fixture_g_1") in found


# Row 8: condition rules (CONTRACTS §1.4, §2.2.2, §3.2).


def test_row_8_the_same_initials_in_different_case_are_one_checker(tmp_path):
    settings, result = builds_after(
        tmp_path,
        ("conditions", COND_DOC, "checker_1_initials", "ab"),
        ("conditions", COND_DOC, "checker_2_initials", "AB"),
    )
    assert [item["opportunity_id"] for item in result.excluded] == ["opp_fixture_b"]
    assert load_built(settings, "manifest.json")["opportunity_count"] == 17


def test_row_8_an_unverified_row_with_no_source_still_fails(tmp_path):
    found = problems_after(
        tmp_path,
        ("conditions", COND_DOC, "checker_2_initials", ""),
        ("conditions", COND_DOC, "source_url", ""),
    )
    assert ("conditions", "source_url", COND_DOC) in found


def test_row_8_a_number_condition_needs_a_number(tmp_path):
    found = problems_after(tmp_path, ("conditions", COND_MARKS, "value", "sixty"))
    assert ("conditions", "value", COND_MARKS) in found


def test_row_8_between_needs_an_upper_bound_at_or_above_the_lower(tmp_path):
    found = problems_after(
        tmp_path,
        ("conditions", COND_MARKS, "operator", "between"),
        ("conditions", COND_MARKS, "value_2", "10"),
    )
    assert ("conditions", "value_2", COND_MARKS) in found
    found = problems_after_fresh(tmp_path, ("conditions", COND_MARKS, "operator", "between"))
    assert ("conditions", "value_2", COND_MARKS) in found


def problems_after_fresh(tmp_path, *edits):
    folder = tmp_path / "fresh"
    folder.mkdir()
    return problems_after(folder, *edits)


def test_row_8_an_upper_bound_on_another_operator_fails(tmp_path):
    found = problems_after(tmp_path, ("conditions", COND_MARKS, "value_2", "70"))
    assert ("conditions", "value_2", COND_MARKS) in found


def test_row_8_a_mistyped_answer_value_cannot_silently_fail_every_student(tmp_path):
    found = problems_after(tmp_path, ("conditions", COND_STAGE, "value", "class_11|clas_12"))
    assert ("conditions", "value", COND_STAGE) in found


def test_row_8_a_condition_on_an_unknown_field_fails(tmp_path):
    found = problems_after(tmp_path, ("conditions", COND_MARKS, "field_id", "f_fixture_nothing"))
    assert ("conditions", "field_id", COND_MARKS) in found


def test_row_8_a_condition_type_must_suit_the_field(tmp_path):
    found = problems_after(tmp_path, ("conditions", COND_MARKS, "field_id", "f_can_relocate"))
    assert ("conditions", "field_id", COND_MARKS) in found


def test_row_8_a_document_condition_needs_the_document_listed_for_that_opportunity(tmp_path):
    found = problems_after(tmp_path, ("conditions", COND_DOC, "field_id", "doc_fixture_photo"))
    assert ("conditions", "field_id", COND_DOC) in found


def test_row_8_a_fix_step_is_required_unless_it_cannot_change(tmp_path):
    found = problems_after(tmp_path, ("conditions", COND_DOC, "fix_step_en", ""))
    assert ("conditions", "fix_step_en", COND_DOC) in found


def test_row_8_a_number_in_a_fix_step_must_be_a_slot(tmp_path):
    found = problems_after(
        tmp_path, ("conditions", COND_DOC, "fix_step_en", "Wait for 7 months.")
    )
    assert ("conditions", "fix_step_en", COND_DOC) in found
    folder = tmp_path / "slot"
    folder.mkdir()
    builds_after(folder, ("conditions", COND_DOC, "fix_step_en", "Wait for {months} months."))


def test_row_8_an_as_of_date_must_appear_in_the_quote(tmp_path):
    age = "cond_fixture_d_age"
    found = problems_after(tmp_path, ("conditions", age, "as_of_date", "2026-07-01"))
    assert ("conditions", "as_of_date", age) in found

    folder = tmp_path / "quoted"
    folder.mkdir()
    settings, _ = builds_after(
        folder,
        ("conditions", age, "as_of_date", "2026-07-01"),
        ("conditions", age, "source_quote", "FIXTURE QUOTE: age as on 1st July, 2026."),
    )
    opportunities = load_built(settings, "opportunities.json")["opportunities"]
    conditions = [c for o in opportunities for c in o["conditions"]]
    assert next(c for c in conditions if c["condition_id"] == age)["as_of_date"] == "2026-07-01"


def test_row_8_a_duplicate_id_fails(tmp_path):
    found = problems_after(tmp_path, add=[("conditions", COND_DOC, {})])
    assert ("conditions", "condition_id", COND_DOC) in found


def test_row_8_a_badly_formed_id_fails(tmp_path):
    found = problems_after(tmp_path, ("timing", WINDOW, "timing_id", "Window-1"))
    assert ("timing", "timing_id", "Window-1") in found


def test_row_8_a_source_url_must_be_a_web_address(tmp_path):
    found = problems_after(tmp_path, ("conditions", COND_DOC, "source_url", "see the notice"))
    assert ("conditions", "source_url", COND_DOC) in found


# Questions and pictures (CONTRACTS §2.2.7, ADR-0022).


def test_an_unknown_picture_fails_the_build(tmp_path):
    sheets = copy_sheets(tmp_path)
    settings = fixture_settings(tmp_path, sheets)
    edit_cell(sheets, "questions", "q_fixture_stage", "picture_id", "pic_fixture_missing")
    with pytest.raises(BuildFailed) as failure:
        build_pack(settings)
    found = {(p.tab, p.column, p.row_id) for p in failure.value.problems}
    assert ("questions", "picture_id", "q_fixture_stage") in found


def test_a_sensitive_question_must_be_tier_3(tmp_path):
    found = problems_after(tmp_path, ("questions", "q_fixture_income", "tier", "1"))
    assert ("questions", "tier", "q_fixture_income") in found


def test_tier_3_needs_a_sensitive_class(tmp_path):
    found = problems_after(tmp_path, ("questions", "q_fixture_income", "sensitive_class", "none"))
    assert ("questions", "sensitive_class", "q_fixture_income") in found


def test_a_second_interest_question_fails(tmp_path):
    found = problems_after(tmp_path, ("questions", "q_fixture_hostel", "tier", "2"))
    assert ("questions", "tier", "q_fixture_hostel") in found


# Personas (CONTRACTS §2.2.8, DAT-5).


def test_row_4_every_persona_needs_a_hand_worked_row_for_every_opportunity(tmp_path):
    sheets = copy_sheets(tmp_path)
    path = sheets / "persona_expected.csv"
    lines = path.read_text(encoding="utf-8").splitlines(keepends=True)
    path.write_text("".join(lines[:1] + lines[2:]), encoding="utf-8")
    with pytest.raises(BuildFailed) as failure:
        build_pack(fixture_settings(tmp_path, sheets))
    found = {(p.tab, p.row_id) for p in failure.value.problems}
    assert ("persona_expected", "per_fixture_asha") in found


def test_row_4_a_hand_worked_row_needs_the_initials_of_who_worked_it(tmp_path):
    sheets = copy_sheets(tmp_path)
    path = sheets / "persona_expected.csv"
    path.write_text(
        path.read_text(encoding="utf-8").replace(",FX,Class 12 is listed", ",,Class 12 is listed"),
        encoding="utf-8",
    )
    with pytest.raises(BuildFailed) as failure:
        build_pack(fixture_settings(tmp_path, sheets))
    assert any(p.column == "worked_by_initials" for p in failure.value.problems)


def test_prefer_not_to_say_is_only_for_sensitive_questions(tmp_path):
    sheets = copy_sheets(tmp_path)
    path = sheets / "persona_answers.csv"
    path.write_text(
        path.read_text(encoding="utf-8").replace(
            "per_fixture_asha,f_education_stage,answered,class_12,,",
            "per_fixture_asha,f_education_stage,prefer_not_to_say,,,",
        ),
        encoding="utf-8",
    )
    with pytest.raises(BuildFailed) as failure:
        build_pack(fixture_settings(tmp_path, sheets))
    assert any(p.column == "answer_state" for p in failure.value.problems)


# A real build (CONTRACTS §7.1, row 36).


def test_a_clean_sheet_builds_as_a_real_pack(tmp_path):
    sheets = to_real_looking_sheet(tmp_path)
    settings = real_settings(tmp_path, sheets)
    result = build_pack(settings)
    assert result.opportunity_count == 18
    assert load_built(settings, "manifest.json")["fixture"] is False


@pytest.mark.parametrize(
    ("tab", "key", "column", "value"),
    [
        ("opportunities", "opp_sample_a", "name_en", "FIXTURE Scholarship A"),
        ("opportunities", "opp_sample_a", "official_url", "https://fixture.invalid/x"),
        ("conditions", "cond_sample_a_marks", "source_quote", "FIXTURE QUOTE: rule."),
        ("conditions", "cond_sample_a_marks", "checker_1_initials", "FX"),
    ],
)
def test_a_real_build_refuses_fixture_content(tmp_path, tab, key, column, value):
    sheets = to_real_looking_sheet(tmp_path)
    edit_cell(sheets, tab, key, column, value)
    with pytest.raises(BuildFailed) as failure:
        build_pack(real_settings(tmp_path, sheets))
    assert (tab, column, key) in {(p.tab, p.column, p.row_id) for p in failure.value.problems}


def test_a_real_build_accepts_the_ordinary_word_fixture(tmp_path):
    sheets = to_real_looking_sheet(tmp_path)
    edit_cell(sheets, "opportunities", "opp_sample_a", "provider", "Light fixture makers board")
    assert build_pack(real_settings(tmp_path, sheets)).opportunity_count == 18


def test_row_36_a_learning_link_must_be_an_official_source(tmp_path):
    sheets = to_real_looking_sheet(tmp_path)
    edit_cell(sheets, "learning_links", "link_sample_a_course", "url", "https://example.com/free")
    with pytest.raises(BuildFailed) as failure:
        build_pack(real_settings(tmp_path, sheets))
    found = {(p.tab, p.column, p.row_id) for p in failure.value.problems}
    assert ("learning_links", "url", "link_sample_a_course") in found


def test_row_36_an_official_learning_link_is_kept_with_its_source(tmp_path):
    sheets = to_real_looking_sheet(tmp_path)
    settings = real_settings(tmp_path, sheets)
    build_pack(settings)
    opportunities = load_built(settings, "opportunities.json")["opportunities"]
    links = [link for o in opportunities for link in o["learning_links"]]
    assert [link["link_id"] for link in links] == ["link_sample_a_course"]
    assert links[0]["source"]["quote"]


def test_a_district_opportunity_from_another_district_fails(tmp_path):
    sheets = to_real_looking_sheet(tmp_path)
    edit_cell(sheets, "opportunities", "opp_sample_a", "district", "somewhere_else")
    with pytest.raises(BuildFailed) as failure:
        build_pack(real_settings(tmp_path, sheets))
    found = {(p.tab, p.column, p.row_id) for p in failure.value.problems}
    assert ("opportunities", "district", "opp_sample_a") in found


def test_placeholder_text_is_recorded_in_the_manifest(tmp_path):
    settings, _ = builds_after(
        tmp_path, ("opportunities", "opp_fixture_a", "where_text_en", "PLACEHOLDER office.")
    )
    manifest = load_built(settings, "manifest.json")
    assert manifest["has_placeholders"] is True
    assert manifest["placeholder_items"] == ["opportunities.opp_fixture_a.where_text_en"]


def test_a_fixture_build_cannot_write_into_the_shipped_packs_folder(tmp_path, capsys):
    sheets = copy_sheets(tmp_path)
    code = main(["--sheets", str(sheets), "--fixture", "--district", "fixture_district_one"])
    assert code == 1
    assert "--out" in capsys.readouterr().out
