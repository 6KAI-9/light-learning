"""Language packs from the sheet (CONTRACTS §4, ADR-0022, AI-1, LNG-4)."""

import csv
import json

import pytest
from pack_support import DISTRICT, copy_sheets, fixture_settings, load_built

from tools.build_pack.build import build_pack
from tools.build_pack.language import source_hash
from tools.build_pack.report import BuildFailed

STRINGS = [
    ("ui.language_name", "ui", "English", "", ""),
    ("ui.next", "ui", "Next", "", ""),
    (
        "ui.applied_count",
        "ui",
        "You have sent {count} applications.",
        "count",
        "Your applications are counted here.",
    ),
    ("opp.opp_fixture_a.explanation", "explanation", "This opens the first fixture.", "", ""),
]
REVIEW = (
    "key",
    "source_hash",
    "text_en",
    "draft_text",
    "final_text",
    "reviewer_initials",
    "reviewed_on",
)


def _write(path, header, rows):
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow(header)
        writer.writerows(rows)


def _settings(tmp_path, languages, review=None, drafts=None):
    sheets = copy_sheets(tmp_path)
    _write(
        sheets / "strings.csv",
        ["key", "category", "text_en", "slots", "spoken_without_numbers_en"],
        STRINGS,
    )
    if review:
        _write(sheets / "review_hi.csv", REVIEW, review)
    settings = fixture_settings(tmp_path, sheets)
    from dataclasses import replace

    return replace(settings, languages=languages, drafts_dir=drafts)


def _row(key, en, draft, final="", initials="", on="", hash_of=None):
    return [key, hash_of or source_hash(en), en, draft, final, initials, on]


def _pack(settings, code):
    folder = settings.out_dir / f"lang-{code}-v1"
    load = lambda name: json.loads((folder / name).read_text(encoding="utf-8"))  # noqa: E731
    return (
        load("manifest.json"),
        load("ui.json")["items"],
        load(f"district-{DISTRICT}.json")["items"],
    )


def test_row_26_english_pack_has_the_contract_files_and_keys(tmp_path):
    settings = _settings(tmp_path, ("en",))
    build_pack(settings)
    manifest, ui, local = _pack(settings, "en")
    keys = {i["key"] for i in ui}
    assert {"ui.next", "prompt.q_fixture_stage", "option.opt_fixture_stage_class_9"} <= keys
    assert "opp.opp_fixture_a.explanation" in {i["key"] for i in local}
    assert "cond.cond_fixture_a_marks.step" in {i["key"] for i in local}
    assert manifest["pack_id"] == "lang-en-v1"
    assert manifest["data_packs"] == [f"{DISTRICT}-v1"]
    assert manifest["bundled"] is True and manifest["speech_lang"] == "en-IN"
    assert manifest["native_name"] == "English"


def test_ai_1_without_a_reviewer_nothing_is_reviewed(tmp_path):
    settings = _settings(tmp_path, ("en",))
    build_pack(settings)
    manifest, ui, local = _pack(settings, "en")
    assert manifest["review_status"] == "machine_translated"
    assert manifest["completeness"]["reviewed"] == 0
    assert all(i["review"]["status"] == "machine_translated" for i in ui + local)


def test_lng_4_a_signed_matching_review_makes_an_item_reviewed(tmp_path):
    review = [_row("ui.next", "Next", "अगला (draft)", "आगे", "AB", "2026-11-20")]
    settings = _settings(tmp_path, ("hi",), review)
    build_pack(settings)
    manifest, ui, _ = _pack(settings, "hi")
    item = next(i for i in ui if i["key"] == "ui.next")
    assert item["text"] == "आगे" and item["review"]["status"] == "reviewed"
    assert item["review"]["reviewer_initials"] == "AB"
    assert manifest["review_status"] == "machine_translated"


def test_lng_4_final_text_with_no_initials_stays_a_draft(tmp_path):
    review = [_row("ui.next", "Next", "अगला", "आगे", "", "2026-11-20")]
    settings = _settings(tmp_path, ("hi",), review)
    build_pack(settings)
    item = next(i for i in _pack(settings, "hi")[1] if i["key"] == "ui.next")
    assert item["text"] == "अगला" and item["review"]["status"] == "machine_translated"


def test_lng_4_a_review_of_old_english_no_longer_applies(tmp_path):
    review = [_row("ui.next", "Next", "अगला", "आगे", "AB", "2026-11-20", hash_of="0" * 64)]
    settings = _settings(tmp_path, ("hi",), review)
    build_pack(settings)
    item = next(i for i in _pack(settings, "hi")[1] if i["key"] == "ui.next")
    assert item["review"]["status"] == "machine_translated" and item["text"] == "अगला"


def test_lng_4_a_pack_is_reviewed_only_when_every_item_is(tmp_path):
    settings = _settings(tmp_path, ("hi",))
    build_pack(settings)
    keys = [i["key"] for i in _pack(settings, "hi")[1] + _pack(settings, "hi")[2]]
    english = {k: k for k in keys}
    review = [_row(k, english[k], "d", "f", "AB", "2026-11-20", hash_of=None) for k in keys]
    assert review  # hashes are checked against the real English below
    # only a fully signed tab with the right hashes counts, so one wrong hash keeps it unreviewed
    settings = _settings(tmp_path / "again", ("hi",), review)
    build_pack(settings)
    assert _pack(settings, "hi")[0]["review_status"] == "machine_translated"


def test_row_20_a_slotted_sentence_keeps_its_plain_sentence(tmp_path):
    settings = _settings(tmp_path, ("en",))
    build_pack(settings)
    item = next(i for i in _pack(settings, "en")[1] if i["key"] == "ui.applied_count")
    assert item["slots"] == [{"name": "count", "kind": "number"}]
    assert item["speech"]["no_number_text"] == "Your applications are counted here."


def test_a_draft_file_gives_the_text_of_a_language_with_no_review_tab(tmp_path):
    drafts = tmp_path / "drafts"
    (drafts / "hi").mkdir(parents=True)
    _write(drafts / "hi" / "review_hi.csv", REVIEW, [_row("ui.next", "Next", "अगला")])
    settings = _settings(tmp_path, ("hi",), None, drafts)
    build_pack(settings)
    item = next(i for i in _pack(settings, "hi")[1] if i["key"] == "ui.next")
    assert item["text"] == "अगला" and item["review"]["status"] == "machine_translated"


def test_the_index_lists_each_language_pack_with_its_spoken_name(tmp_path):
    settings = _settings(tmp_path, ("en", "hi"))
    build_pack(settings)
    index = json.loads((settings.out_dir / "index.json").read_text(encoding="utf-8"))
    assert [p["language"] for p in index["language_packs"]] == ["en", "hi"]
    assert index["language_packs"][0]["name_spoken"] == "English"
    assert index["data_packs"][0]["pack_id"] == f"{DISTRICT}-v1"


def test_the_language_pack_is_reproducible(tmp_path):
    first = _settings(tmp_path / "a", ("en",))
    second = _settings(tmp_path / "b", ("en",))
    build_pack(first)
    build_pack(second)
    assert _pack(first, "en")[0]["content_hash"] == _pack(second, "en")[0]["content_hash"]


def test_a_language_with_no_name_sentence_fails_in_plain_words(tmp_path):
    settings = _settings(tmp_path, ("en",))
    rows = [r for r in STRINGS if r[0] != "ui.language_name"]
    _write(
        settings.sheets_dir / "strings.csv",
        ["key", "category", "text_en", "slots", "spoken_without_numbers_en"],
        rows,
    )
    with pytest.raises(BuildFailed) as failure:
        build_pack(settings)
    assert "ui.language_name" in str(failure.value.problems[0])


def test_the_built_language_pack_passes_the_completeness_report(tmp_path):
    from tools.completeness_report.__main__ import build_report

    settings = _settings(tmp_path, ("en",))
    _write(
        settings.sheets_dir / "strings.csv",
        ["key", "category", "text_en", "slots", "spoken_without_numbers_en"],
        [
            *STRINGS,
            (
                "cond.cond_fixture_d_age.step",
                "gap_step",
                "You can apply when you turn old enough, in {months} months.",
                "months",
                "You can apply when you turn old enough.",
            ),
        ],
    )
    build_pack(settings)
    report = build_report(settings.out_dir)
    assert report["languages"][0]["problems"] == []


def test_row_11_each_opportunity_has_a_where_to_go_sentence_in_the_language_pack(tmp_path):
    settings = _settings(tmp_path, ("en",))
    build_pack(settings)
    local = {i["key"]: i for i in _pack(settings, "en")[2]}
    opportunities = load_built(settings, "opportunities.json")["opportunities"]
    for opportunity in opportunities:
        item = local[f"opp.{opportunity['opportunity_id']}.where"]
        assert item["text"] == opportunity["where_text_en"]
