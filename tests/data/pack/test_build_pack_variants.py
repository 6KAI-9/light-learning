"""One test per way a sheet can go wrong, from the reviewer's variants.json (CONTRACTS §2.3)."""

import pytest
from pack_support import copy_sheets, fixture_settings, load_built, variants

from tools.build_pack.build import build_pack
from tools.build_pack.report import BuildFailed

ALL = {variant["id"]: variant["expect"] for variant in variants()}

ROW_8_FAILS = [
    "fail_missing_name",
    "fail_condition_no_url",
    "fail_condition_no_quote",
    "fail_condition_no_date",
    "fail_condition_no_fix_type",
    "fail_bad_list_value",
    "fail_operator_wrong_type",
    "fail_unknown_id",
    "fail_verified_no_condition",
]
ROW_9_FAILS = ["fail_bad_date", "fail_date_no_source", "fail_verified_no_timing"]
ROW_11_FAILS = ["fail_verified_no_document", "fail_verified_no_step", "fail_verified_no_where"]
EXCLUDED = [
    "exclude_condition_one_initial",
    "exclude_timing_same_initials",
    "exclude_document_no_initials",
    "exclude_step_one_initial",
    "exclude_opportunity_one_initial",
]


def assert_fails_at(tmp_path, variant: str) -> None:
    expect = ALL[variant]
    settings = fixture_settings(tmp_path, copy_sheets(tmp_path, variant))
    with pytest.raises(BuildFailed) as failure:
        build_pack(settings)
    found = {(p.tab, p.column, p.row_id) for p in failure.value.problems}
    assert (expect["tab"], expect["column"], expect["row"]) in found
    assert not (settings.out_dir / f"{settings.district}-v1").exists()


def test_every_variant_has_a_test():
    covered = ROW_8_FAILS + ROW_9_FAILS + ROW_11_FAILS + EXCLUDED
    assert set(covered) | {"drop_link_only", "warn_few_and_uncovered"} == set(ALL)


@pytest.mark.parametrize("variant", ROW_8_FAILS)
def test_row_8_a_bad_sheet_fails_the_build_and_names_the_cell(tmp_path, variant):
    assert_fails_at(tmp_path, variant)


@pytest.mark.parametrize("variant", ROW_9_FAILS)
def test_row_9_a_date_problem_fails_the_build_and_names_the_cell(tmp_path, variant):
    assert_fails_at(tmp_path, variant)


@pytest.mark.parametrize("variant", ROW_11_FAILS)
def test_row_11_a_verified_opportunity_with_an_incomplete_pathway_fails(tmp_path, variant):
    assert_fails_at(tmp_path, variant)


@pytest.mark.parametrize("variant", EXCLUDED)
def test_row_8_an_unverified_row_excludes_its_whole_opportunity(tmp_path, variant):
    expected = ALL[variant]["opportunity_ids"]
    settings = fixture_settings(tmp_path, copy_sheets(tmp_path, variant))
    result = build_pack(settings)

    assert [item["opportunity_id"] for item in result.excluded] == expected
    assert all(item["reason"] for item in result.excluded)
    built = load_built(settings, "opportunities.json")["opportunities"]
    ids = [item["opportunity_id"] for item in built]
    assert not set(expected) & set(ids)
    assert len(ids) == 17

    manifest = load_built(settings, "manifest.json")
    assert [item["opportunity_id"] for item in manifest["excluded"]] == expected
    assert manifest["opportunity_count"] == 17

    for persona in load_built(settings, "personas.json")["personas"]:
        assert not {row["opportunity_id"] for row in persona["expected"]} & set(expected)


def test_row_36_an_unverified_learning_link_drops_only_that_link(tmp_path):
    expect = ALL["drop_link_only"]
    settings = fixture_settings(tmp_path, copy_sheets(tmp_path, "drop_link_only"))
    result = build_pack(settings)

    assert [item["link_id"] for item in result.dropped_links] == expect["link_ids"]
    assert result.excluded == []
    built = {
        item["opportunity_id"]: item
        for item in load_built(settings, "opportunities.json")["opportunities"]
    }
    for opportunity_id in expect["opportunity_ids_kept"]:
        assert built[opportunity_id]["learning_links"] == []


def test_few_opportunities_and_uncovered_stages_only_warn(tmp_path):
    expect = ALL["warn_few_and_uncovered"]
    settings = fixture_settings(tmp_path, copy_sheets(tmp_path, "warn_few_and_uncovered"))
    result = build_pack(settings)

    assert result.opportunity_count == expect["opportunity_count"]
    assert sorted(result.uncovered_stages) == sorted(expect["uncovered_stages"])
    assert any("fewer than 10" in warning for warning in result.warnings)
    assert any("class_9_10" in warning for warning in result.warnings)
    assert load_built(settings, "manifest.json")["opportunity_count"] == 3
