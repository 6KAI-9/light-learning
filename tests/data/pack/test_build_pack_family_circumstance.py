"""Row 15: the family_circumstance sensitive class (ADR-0031). Fake fixture sheet only."""

import pytest
from pack_support import copy_sheets, edit_cell, fixture_settings, load_built

from tools.build_pack.build import build_pack
from tools.build_pack.report import BuildFailed


def build_with(tmp_path, *edits):
    sheets = copy_sheets(tmp_path)
    for tab, key, column, value in edits:
        edit_cell(sheets, tab, key, column, value)
    settings = fixture_settings(tmp_path, sheets)
    return settings, build_pack(settings)


def test_row_15_a_condition_on_a_family_circumstance_field_flags_the_opportunity(tmp_path):
    settings, result = build_with(
        tmp_path, ("questions", "q_fixture_minority", "sensitive_class", "family_circumstance")
    )
    found = load_built(settings, "opportunities.json")["opportunities"]
    by_id = {o["opportunity_id"]: o for o in found}
    assert by_id["opp_fixture_k"]["sensitive"] is True
    assert by_id["opp_fixture_k"]["sensitive_reasons"] == ["family_circumstance"]
    assert result.sensitive_count == 5


def test_row_15_a_document_can_reveal_a_family_circumstance(tmp_path):
    sheets = copy_sheets(tmp_path)
    edit_cell(sheets, "documents", "doc_fixture_photo", "reveals_sensitive", "family_circumstance")
    settings = fixture_settings(tmp_path, sheets)
    build_pack(settings)
    found = load_built(settings, "opportunities.json")["opportunities"]
    by_id = {o["opportunity_id"]: o for o in found}
    assert by_id["opp_fixture_a"]["sensitive_reasons"] == ["family_circumstance"]


def test_row_15_a_family_circumstance_question_must_be_tier_3(tmp_path):
    sheets = copy_sheets(tmp_path)
    edit_cell(sheets, "questions", "q_fixture_minority", "sensitive_class", "family_circumstance")
    edit_cell(sheets, "questions", "q_fixture_minority", "tier", "1")
    with pytest.raises(BuildFailed) as failure:
        build_pack(fixture_settings(tmp_path, sheets))
    found = {(p.tab, p.column, p.row_id) for p in failure.value.problems}
    assert ("questions", "tier", "q_fixture_minority") in found
