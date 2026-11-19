"""Interest-tag build rule (CONTRACTS §2.2.7, ADR-0031, PRD row 31 ordering inputs)."""

import pytest
from pack_support import copy_sheets, edit_cell, fixture_settings, read_tab

from tools.build_pack.build import build_pack
from tools.build_pack.report import BuildFailed


def first_interest_option(sheets):
    rows = read_tab(sheets, "question_options")
    return next(r["option_id"] for r in rows if r["question_id"] == "q_fixture_interest")


def tag_with(tmp_path, tag):
    sheets = copy_sheets(tmp_path)
    option = first_interest_option(sheets)
    edit_cell(sheets, "question_options", option, "interest_tags", tag)
    return fixture_settings(tmp_path, sheets), option


def test_row_31_a_type_value_passes(tmp_path):
    settings, _ = tag_with(tmp_path, "scholarship|apprenticeship")
    assert build_pack(settings).built


def test_row_31_a_trade_used_by_an_opportunity_passes(tmp_path):
    settings, _ = tag_with(tmp_path, "Electrician|entrance_exam")
    assert build_pack(settings).built


def test_row_31_an_unknown_word_fails_naming_tab_column_and_value(tmp_path):
    settings, option = tag_with(tmp_path, "scholarship|Plumber")
    with pytest.raises(BuildFailed) as failure:
        build_pack(settings)
    found = [p for p in failure.value.problems if p.column == "interest_tags"]
    assert [(p.tab, p.row_id) for p in found] == [("question_options", option)]
    assert "Plumber" in str(found[0])


def test_row_31_a_trade_of_an_unverified_opportunity_does_not_break_the_build(tmp_path):
    sheets = copy_sheets(tmp_path)
    edit_cell(sheets, "opportunities", "opp_fixture_b", "checker_2_initials", "")
    edit_cell(
        sheets,
        "question_options",
        first_interest_option(sheets),
        "interest_tags",
        "Computer Operator",
    )
    assert build_pack(fixture_settings(tmp_path, sheets)).built
