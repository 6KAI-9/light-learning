"""The optional strings tab fills the spoken no-number sentence of a condition (§2.2.9)."""

from pack_support import copy_sheets, fixture_settings, load_built

from tools.build_pack.build import build_pack

SENTENCE = "You can apply when you turn old enough."


def _opportunity(settings, opportunity_id):
    built = load_built(settings, "opportunities.json")["opportunities"]
    return next(item for item in built if item["opportunity_id"] == opportunity_id)


def test_a_strings_row_fills_the_spoken_sentence_of_its_condition(tmp_path):
    sheets = copy_sheets(tmp_path)
    (sheets / "strings.csv").write_text(
        "key,category,text_en,slots,spoken_without_numbers_en\n"
        f"cond.cond_fixture_d_age.step,gap_step,Wait until you are old enough.,,{SENTENCE}\n",
        encoding="utf-8",
    )
    settings = fixture_settings(tmp_path, sheets)
    build_pack(settings)
    conditions = _opportunity(settings, "opp_fixture_d")["conditions"]
    assert SENTENCE in [c["spoken_without_numbers_en"] for c in conditions]


def test_without_a_strings_tab_the_field_stays_empty(tmp_path):
    sheets = copy_sheets(tmp_path)
    (sheets / "strings.csv").unlink(missing_ok=True)
    settings = fixture_settings(tmp_path, sheets)
    build_pack(settings)
    conditions = _opportunity(settings, "opp_fixture_d")["conditions"]
    assert all(c["spoken_without_numbers_en"] is None for c in conditions)
