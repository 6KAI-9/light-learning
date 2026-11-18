"""Row 20: every sentence has a voice route, never stitched, and numbers have a fallback."""

import json
import shutil
from pathlib import Path

import pytest

from tools.completeness_report.__main__ import build_report, main

FIXTURES = Path(__file__).resolve().parents[2] / "tests" / "fixtures" / "packs"


@pytest.fixture
def packs(tmp_path):
    target = tmp_path / "packs"
    shutil.copytree(FIXTURES, target)
    return target


def _language(report, code):
    return next(lang for lang in report["languages"] if lang["language"] == code)


def _edit_item(packs, pack, key, change):
    path = packs / pack / "ui.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    change(next(i for i in data["items"] if i["key"] == key))
    path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")


def test_row_20_the_fixture_packs_have_no_problems(packs):
    report = build_report(packs)
    assert {lang["language"] for lang in report["languages"]} == {"en", "hi", "qaa"}
    for lang in report["languages"]:
        assert lang["problems"] == [], lang["pack_id"]


def test_row_20_counts_match_the_manifest(packs):
    hindi = _language(build_report(packs), "hi")
    manifest = json.loads((packs / "lang-hi-v1" / "manifest.json").read_text(encoding="utf-8"))
    assert hindi["totals"] == manifest["completeness"]


def test_row_20_a_text_only_item_is_listed(packs):
    assert "ui.text_only_sample" in _language(build_report(packs), "hi")["text_only_keys"]


def test_row_20_prompts_explanations_and_summaries_are_listed_with_route_and_review(packs):
    sentences = _language(build_report(packs), "hi")["sentences"]
    assert {s["category"] for s in sentences} == {"prompt", "explanation", "summary_sentence"}
    assert all(s["review_status"] == "machine_translated" for s in sentences)


def test_row_20_a_number_with_no_plain_sentence_is_a_problem(packs):
    _edit_item(
        packs, "lang-hi-v1", "ui.applied_count", lambda i: i["speech"].update(no_number_text=None)
    )
    kinds = {p["kind"] for p in _language(build_report(packs), "hi")["problems"]}
    assert "number_no_fallback" in kinds


def test_row_20_a_plain_sentence_that_still_has_a_number_is_a_problem(packs):
    _edit_item(
        packs,
        "lang-hi-v1",
        "ui.applied_count",
        lambda i: i["speech"].update(no_number_text="You sent 3."),
    )
    kinds = {p["kind"] for p in _language(build_report(packs), "hi")["problems"]}
    assert "number_in_fallback" in kinds


def test_row_20_a_stitched_sentence_is_a_problem(packs):
    _edit_item(
        packs, "lang-hi-v1", "ui.next", lambda i: i["speech"].update(spoken_text=["Go", "on"])
    )
    kinds = {p["kind"] for p in _language(build_report(packs), "hi")["problems"]}
    assert "stitched" in kinds


def test_row_20_a_missing_clip_is_a_problem(packs):
    for clip in (packs / "lang-hi-v1" / "audio").glob("*.wav"):
        clip.unlink()
    kinds = {p["kind"] for p in _language(build_report(packs), "hi")["problems"]}
    assert "missing_clip" in kinds


def test_row_20_review_without_a_person_is_a_problem(packs):
    _edit_item(packs, "lang-hi-v1", "ui.next", lambda i: i["review"].update(status="reviewed"))
    kinds = {p["kind"] for p in _language(build_report(packs), "hi")["problems"]}
    assert "reviewed_without_person" in kinds


def test_row_20_the_command_writes_the_metrics_file_and_exits_by_problems(packs, tmp_path, capsys):
    out = tmp_path / "languages.json"
    assert main(["--packs", str(packs), "--out", str(out)]) == 0
    assert json.loads(out.read_text(encoding="utf-8"))["languages"]
    _edit_item(
        packs, "lang-hi-v1", "ui.applied_count", lambda i: i["speech"].update(no_number_text=None)
    )
    assert main(["--packs", str(packs), "--out", str(out)]) == 1
    assert "ui.applied_count" in capsys.readouterr().out


def test_row_20_no_packs_means_an_empty_report_and_exit_0(tmp_path, capsys):
    out = tmp_path / "languages.json"
    assert main(["--packs", str(tmp_path / "none"), "--out", str(out)]) == 0
    assert json.loads(out.read_text(encoding="utf-8"))["languages"] == []
