"""AI-1, LNG-4, row 32: drafts for any code, labelled unreviewed, slots kept, quotes untouched."""

import csv
import json
from pathlib import Path

import pytest

from tools.draft_translations.__main__ import main
from tools.draft_translations.build import write_drafts
from tools.draft_translations.sources import from_data_pack, from_strings_tab, source_hash
from tools.draft_translations.translate import SlotsChanged, StubTranslator

PACK = (
    Path(__file__).resolve().parents[2] / "tests" / "fixtures" / "packs" / "fixture_district_one-v1"
)


def _rows(folder, code):
    with (folder / f"review_{code}.csv").open(encoding="utf-8", newline="") as handle:
        return list(csv.DictReader(handle))


def test_row_32_the_data_pack_gives_its_english_sentences_by_contract_key():
    strings = from_data_pack(PACK)
    assert strings["prompt.q_fixture_stage"] == "What are you studying now?"
    assert strings["cond.cond_fixture_a_marks.step"] == "Pass the fixture marks exam."
    assert "opp.opp_fixture_a.name" in strings


def test_row_32_official_quotes_are_never_collected():
    pack = json.loads((PACK / "opportunities.json").read_text(encoding="utf-8"))
    quotes = {c["source"]["quote"] for o in pack["opportunities"] for c in o["conditions"]}
    assert quotes and not quotes & set(from_data_pack(PACK).values())


def test_row_32_any_language_code_gets_drafts_labelled_unreviewed(tmp_path):
    strings = from_data_pack(PACK)
    folder = write_drafts(strings, "xx", StubTranslator(), tmp_path)
    rows = _rows(folder, "xx")
    assert len(rows) == len(strings)
    assert all(r["final_text"] == "" and r["reviewer_initials"] == "" for r in rows)
    status = json.loads((folder / "status.json").read_text(encoding="utf-8"))
    assert status["review_status"] == "machine_translated"
    assert "not yet reviewed" in status["label"]


def test_row_32_each_row_records_the_hash_of_its_english(tmp_path):
    folder = write_drafts({"ui.next": "Next"}, "xx", StubTranslator(), tmp_path)
    assert _rows(folder, "xx")[0]["source_hash"] == source_hash("Next")


def test_row_32_slots_are_kept(tmp_path):
    folder = write_drafts({"ui.n": "You have {count} matches."}, "xx", StubTranslator(), tmp_path)
    assert "{count}" in _rows(folder, "xx")[0]["draft_text"]


def test_row_32_a_draft_that_loses_a_slot_is_refused(tmp_path):
    class Lossy:
        name = "lossy"

        def translate(self, texts, language):
            return ["no slot here" for _ in texts]

    with pytest.raises(SlotsChanged):
        write_drafts({"ui.n": "You have {count} matches."}, "xx", Lossy(), tmp_path)


def test_row_32_the_command_drafts_a_second_language_without_a_code_change(tmp_path, capsys):
    out = tmp_path / "drafts"
    assert main(["xx", "--pack", str(PACK), "--out", str(out)]) == 0
    assert (out / "xx" / "review_xx.csv").is_file()
    assert "not yet reviewed" in capsys.readouterr().out


def test_row_32_the_command_reads_the_strings_tab(tmp_path):
    strings = tmp_path / "strings.csv"
    strings.write_text(
        "key,category,text_en,slots,spoken_without_numbers_en\nui.next,ui,Next,,\n",
        encoding="utf-8",
    )
    assert from_strings_tab(strings) == {"ui.next": "Next"}


def test_row_32_a_bad_code_is_refused(tmp_path):
    assert main(["not a code", "--out", str(tmp_path)]) == 1


def test_row_32_with_no_sentences_nothing_is_drafted(tmp_path):
    assert main(["xx", "--strings", str(tmp_path / "none.csv"), "--out", str(tmp_path)]) == 0
    assert not (tmp_path / "xx").exists()


def test_row_32_the_where_to_go_sentence_of_each_opportunity_is_collected():
    strings = from_data_pack(PACK)
    opportunities = json.loads((PACK / "opportunities.json").read_text(encoding="utf-8"))
    for opportunity in opportunities["opportunities"]:
        key = f"opp.{opportunity['opportunity_id']}.where"
        assert strings[key] == opportunity["where_text_en"]
