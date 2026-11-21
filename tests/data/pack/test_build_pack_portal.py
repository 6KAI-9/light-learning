"""ADR-0042: Useful Links and the FAQ in the pack (rows 57, 58, CONTRACTS §2.2.10, §2.2.11)."""

import json
from dataclasses import replace

import pytest
from pack_support import (
    FAQ_GROUPS,
    add_columns,
    add_portal_tabs,
    copy_sheets,
    faq_row,
    fixture_settings,
    full_faq,
    link_row,
    load_built,
    real_settings,
    remove_portal_tabs,
    to_real_looking_sheet,
)

from tools.build_pack.build import build_pack
from tools.build_pack.report import BuildFailed

NEW_COLUMNS = {"streams": "", "streams_source_url": "", "streams_quote": "", "pwd_relevant": "no"}
DRAFT_STRINGS = [
    ("ui.language_name", "ui", "English", "", ""),
    ("ui.next", "ui", "Next", "", ""),
]


def build_with(tmp_path, links=(), faq=(), sheets_fix=None):
    sheets = copy_sheets(tmp_path)
    add_portal_tabs(sheets, links, faq)
    if sheets_fix:
        sheets_fix(sheets)
    settings = fixture_settings(tmp_path, sheets)
    return settings, build_pack(settings)


def failures(tmp_path, links=(), faq=()):
    sheets = copy_sheets(tmp_path)
    add_portal_tabs(sheets, links, faq)
    with pytest.raises(BuildFailed) as failure:
        build_pack(fixture_settings(tmp_path, sheets))
    return {(p.tab, p.column, p.row_id) for p in failure.value.problems}


def items_of(settings, code, file="ui.json"):
    path = settings.out_dir / f"lang-{code}-v1" / file
    return {item["key"]: item for item in json.loads(path.read_text("utf-8"))["items"]}


DISTRICT_FILE = "district-fixture_district_one.json"


def real_link(name, **changes):
    """A link row with no fixture marking, for a build that refuses test content."""
    return link_row(
        name,
        name_en=f"Sample link {name}",
        description_en=f"Sample description of {name}.",
        checker_1_initials="AB",
        checker_2_initials="CD",
        **changes,
    )


def real_failures(tmp_path, links):
    """A non-fixture build, where the official-host rule alone decides."""
    sheets = to_real_looking_sheet(tmp_path)
    add_portal_tabs(sheets, links)
    with pytest.raises(BuildFailed) as failure:
        build_pack(real_settings(tmp_path, sheets))
    return {(p.tab, p.column, p.row_id) for p in failure.value.problems}


# Row 57: Useful Links.


def test_row_57_links_json_holds_each_verified_link_in_sort_order(tmp_path):
    settings, _ = build_with(
        tmp_path,
        links=[
            link_row("zeta", sort_order="2"),
            link_row("alpha", sort_order="1", icon="landmark"),
            link_row("meeseva", geographic_scope="state", state="Fixture State", sort_order="3"),
        ],
    )
    built = load_built(settings, "links.json")["links"]
    assert [item["link_id"] for item in built] == ["link_alpha", "link_zeta", "link_meeseva"]
    assert built[0] == {
        "link_id": "link_alpha",
        "url": "https://alpha.gov.in/home",
        "geographic_scope": "national",
        "state": None,
        "icon": "landmark",
        "sort_order": 1,
        "date_checked": "2026-11-20",
        "verified_by": ["FX", "FY"],
        "name_key": "link.link_alpha.name",
        "description_key": "link.link_alpha.description",
    }
    assert built[2]["state"] == "fixture_state" and built[1]["icon"] is None
    manifest = load_built(settings, "manifest.json")
    assert "links.json" in [item["path"] for item in manifest["files"]]


def test_row_57_no_links_tab_means_no_links_file(tmp_path):
    settings, _ = build_with(tmp_path, sheets_fix=remove_portal_tabs)
    manifest = load_built(settings, "manifest.json")
    assert "links.json" not in [item["path"] for item in manifest["files"]]


@pytest.mark.parametrize(
    "url",
    [
        "https://scholarships.gov.in/",
        "https://digilocker.gov.in",
        "https://ap.meeseva.gov.in/home",
        "https://nptel.ac.in/courses",
        "https://swayam.gov.in/",
        "https://polycetap.nic.in/",
        "https://GOV.IN/",
    ],
)
def test_row_57_an_https_link_on_an_official_host_is_accepted(tmp_path, url):
    sheets = to_real_looking_sheet(tmp_path)
    add_portal_tabs(sheets, [real_link("ok", url=url)])
    settings = real_settings(tmp_path, sheets)
    build_pack(settings)
    assert load_built(settings, "links.json")["links"][0]["url"] == url


@pytest.mark.parametrize(
    "url",
    [
        "http://scholarships.gov.in/",
        "https://example.com/",
        "https://evilgov.in/",
        "https://gov.in.example.com/",
        "https://notnic.in/",
        "https://example.com/gov.in",
        "https://user@evil.com/@x.gov.in",
        "ftp://x.gov.in/",
        "www.x.gov.in",
    ],
)
def test_row_57_a_link_off_the_allowlist_or_without_https_fails(tmp_path, url):
    found = real_failures(tmp_path, [real_link("bad", url=url)])
    assert ("links", "url", "link_bad") in found


def test_row_57_a_fixture_link_passes_only_in_a_fixture_build(tmp_path):
    fixture_url = "https://fixture.invalid/link"
    (tmp_path / "fixture").mkdir()
    (tmp_path / "real").mkdir()
    build_with(tmp_path / "fixture", links=[link_row("f", url=fixture_url)])
    found = real_failures(tmp_path / "real", [real_link("f", url=fixture_url)])
    assert ("links", "url", "link_f") in found


def test_row_57_a_link_needs_a_name_description_date_and_a_state_when_state_level(tmp_path):
    found = failures(
        tmp_path,
        links=[
            link_row("a", name_en="", description_en="", date_checked=""),
            link_row("b", geographic_scope="state"),
            link_row("c", geographic_scope="regional"),
            link_row("d", date_checked="20-11-2026"),
            link_row("e", sort_order="first"),
            link_row("g", icon="Not An Icon"),
        ],
    )
    assert {
        ("links", "name_en", "link_a"),
        ("links", "description_en", "link_a"),
        ("links", "date_checked", "link_a"),
        ("links", "state", "link_b"),
        ("links", "geographic_scope", "link_c"),
        ("links", "date_checked", "link_d"),
        ("links", "sort_order", "link_e"),
        ("links", "icon", "link_g"),
    } <= found


def test_row_57_link_ids_are_unique_and_start_with_link(tmp_path):
    found = failures(tmp_path, links=[link_row("a"), link_row("a"), link_row("b", link_id="x_b")])
    assert ("links", "link_id", "link_a") in found
    assert ("links", "link_id", "x_b") in found


def test_row_57_a_link_without_two_different_initials_is_left_out(tmp_path):
    _, result = build_with(
        tmp_path,
        links=[
            link_row("kept"),
            link_row("one", checker_2_initials=""),
            link_row("same", checker_2_initials="FX"),
        ],
    )
    settings = fixture_settings(tmp_path, tmp_path / "sheets")
    assert [i["link_id"] for i in load_built(settings, "links.json")["links"]] == ["link_kept"]
    assert sorted(d["link_id"] for d in result.dropped_links) == ["link_one", "link_same"]


def test_row_57_every_shipped_link_has_both_language_items(tmp_path):
    sheets = copy_sheets(tmp_path)
    add_portal_tabs(sheets, [link_row("a")])
    settings = replace(fixture_settings(tmp_path, sheets), languages=("en", "hi"))
    build_pack(settings)
    by_key = items_of(settings, "en", DISTRICT_FILE)
    for key in ("link.link_a.name", "link.link_a.description"):
        assert by_key[key]["text"] and by_key[key]["category"] == "ui"
    assert items_of(settings, "en").keys().isdisjoint(by_key)
    hindi = items_of(settings, "hi", DISTRICT_FILE)
    assert hindi["link.link_a.name"]["review"]["status"] == "machine_translated"
    assert hindi["link.link_a.description"]["review"]["status"] == "machine_translated"


# Row 58: the FAQ.


def test_row_58_faq_json_holds_the_rows_in_sort_order_with_their_keys(tmp_path):
    settings, _ = build_with(
        tmp_path,
        faq=[
            faq_row("two", "privacy_safety", sort_order="2"),
            faq_row(
                "one",
                "eligibility",
                sort_order="1",
                source_url="https://fixture.invalid/faq",
                date_checked="2026-11-20",
                opportunity_id="opp_fixture_a",
                answer_en="FIXTURE answer with 3 steps.",
            ),
        ],
    )
    built = load_built(settings, "faq.json")["faq"]
    assert [item["faq_id"] for item in built] == ["faq_one", "faq_two"]
    assert built[0] == {
        "faq_id": "faq_one",
        "group": "eligibility",
        "sort_order": 1,
        "source_url": "https://fixture.invalid/faq",
        "opportunity_id": "opp_fixture_a",
        "date_checked": "2026-11-20",
        "question_key": "faq.faq_one.question",
        "answer_key": "faq.faq_one.answer",
    }
    assert built[1]["source_url"] is None and built[1]["opportunity_id"] is None
    assert built[1]["date_checked"] is None


def test_row_58_faq_fields_are_checked(tmp_path):
    found = failures(
        tmp_path,
        faq=[
            faq_row("a", group="parents"),
            faq_row("b", question_en="", answer_en=""),
            faq_row("c", faq_id="c"),
            faq_row("d", sort_order="x"),
            faq_row("e", source_url="https://fixture.invalid/x"),
            faq_row(
                "f",
                opportunity_id="opp_nowhere",
                source_url="https://fixture.invalid/x",
                date_checked="2026-11-20",
            ),
        ],
    )
    assert {
        ("faq", "group", "faq_a"),
        ("faq", "question_en", "faq_b"),
        ("faq", "answer_en", "faq_b"),
        ("faq", "faq_id", "c"),
        ("faq", "sort_order", "faq_d"),
        ("faq", "date_checked", "faq_e"),
        ("faq", "opportunity_id", "faq_f"),
    } <= found


def test_row_58_an_answer_with_a_number_or_about_an_opportunity_needs_a_source(tmp_path):
    found = failures(
        tmp_path,
        faq=[
            faq_row("num", answer_en="Your PIN has 4 digits."),
            faq_row("opp", opportunity_id="opp_fixture_a"),
            faq_row("fine", answer_en="Your PIN stays on your phone."),
        ],
    )
    assert ("faq", "source_url", "faq_num") in found
    assert ("faq", "source_url", "faq_opp") in found
    assert ("faq", "source_url", "faq_fine") not in found


def test_row_58_a_faq_sentence_has_no_slots(tmp_path):
    found = failures(tmp_path, faq=[faq_row("s", answer_en="You have {count} matches.")])
    assert ("faq", "answer_en", "faq_s") in found


def test_row_58_a_faq_about_a_left_out_opportunity_is_left_out_not_shipped(tmp_path):
    def unverify(sheets):
        from pack_support import edit_cell

        edit_cell(sheets, "opportunities", "opp_fixture_a", "checker_2_initials", "")

    settings, result = build_with(
        tmp_path,
        faq=[
            faq_row(
                "gone",
                opportunity_id="opp_fixture_a",
                source_url="https://fixture.invalid/x",
                date_checked="2026-11-20",
            ),
            faq_row("stays"),
        ],
        sheets_fix=unverify,
    )
    assert [i["faq_id"] for i in load_built(settings, "faq.json")["faq"]] == ["faq_stays"]
    assert any("faq_gone" in w for w in result.warnings)


def test_row_58_sixteen_rows_in_all_seven_groups_build_with_no_faq_warning(tmp_path):
    _, result = build_with(tmp_path, faq=full_faq(16))
    assert not [w for w in result.warnings if "FAQ" in w]


@pytest.mark.parametrize("count", [3, 21])
def test_row_58_a_faq_outside_fifteen_to_twenty_rows_warns(tmp_path, count):
    _, result = build_with(tmp_path, faq=full_faq(count))
    assert any("15 to 20" in w and str(count) in w for w in result.warnings)


def test_row_58_a_missing_group_is_named_in_a_warning(tmp_path):
    rows = [row for row in full_faq(18) if row["group"] != "for_families"]
    rows += [
        faq_row(f"x{chr(97 + n)}", "getting_started", sort_order=str(30 + n)) for n in range(3)
    ]
    _, result = build_with(tmp_path, faq=rows)
    warning = next(w for w in result.warnings if "no question in" in w)
    assert "for_families" in warning and "getting_started" not in warning


def test_row_58_the_seven_groups_are_the_contract_list():
    assert FAQ_GROUPS == [
        "getting_started",
        "privacy_safety",
        "eligibility",
        "documents",
        "for_teachers",
        "for_families",
        "accessibility",
    ]


def test_row_58_every_faq_item_is_in_the_english_and_hindi_packs_hindi_unreviewed(tmp_path):
    sheets = copy_sheets(tmp_path)
    add_portal_tabs(sheets, faq=full_faq(16))
    settings = replace(fixture_settings(tmp_path, sheets), languages=("en", "hi"))
    build_pack(settings)
    keys = {f"faq.faq_q{chr(97 + n)}.{p}" for n in range(16) for p in ("question", "answer")}
    for code in ("en", "hi"):
        assert keys <= items_of(settings, code, DISTRICT_FILE).keys()
    item = items_of(settings, "en", DISTRICT_FILE)["faq.faq_qa.answer"]
    assert item["text"] == "FIXTURE answer qa."
    assert item["speech"]["routes"] == ["device"]
    assert item["slots"] == []


def new_sheet(tmp_path):
    sheets = copy_sheets(tmp_path)
    add_columns(sheets, "opportunities", NEW_COLUMNS)
    return sheets


def test_row_55_the_state_name_is_a_language_item_in_ui_json(tmp_path):
    sheets = new_sheet(tmp_path)
    settings = replace(fixture_settings(tmp_path, sheets), languages=("en",))
    build_pack(settings)
    item = items_of(settings, "en")["state.fixture_state.name"]
    assert item["text"] and item["category"] == "ui"
    assert item["review"]["status"] == "machine_translated"


def test_row_55_a_strings_row_for_the_state_name_wins(tmp_path):
    sheets = new_sheet(tmp_path)
    with (sheets / "strings.csv").open("a", encoding="utf-8", newline="") as handle:
        handle.write("state.fixture_state.name,ui,FIXTURE Writtenstate,,\n")
    settings = replace(fixture_settings(tmp_path, sheets), languages=("en",))
    build_pack(settings)
    assert items_of(settings, "en")["state.fixture_state.name"]["text"] == "FIXTURE Writtenstate"


def test_row_55_a_second_state_keeps_the_first_states_name_in_the_language_pack(tmp_path):
    one = fixture_settings(tmp_path, new_sheet(tmp_path))
    one = replace(one, languages=("en",))
    build_pack(one)
    (tmp_path / "two").mkdir()
    sheets = new_sheet(tmp_path / "two")
    for tab in ("opportunities",):
        path = sheets / f"{tab}.csv"
        text = path.read_text(encoding="utf-8").replace(
            "fixture_district_one", "fixture_district_two"
        )
        path.write_text(text.replace("fixture_state", "fixture_state_two"), encoding="utf-8")
    two = replace(
        fixture_settings(tmp_path / "two", sheets),
        out_dir=one.out_dir,
        district="fixture_district_two",
        languages=("en",),
    )
    build_pack(two)
    names = items_of(one, "en")
    assert {"state.fixture_state.name", "state.fixture_state_two.name"} <= names.keys()
    index = json.loads((one.out_dir / "index.json").read_text(encoding="utf-8"))
    assert {p["district"]: p["state"] for p in index["data_packs"]} == {
        "fixture_district_one": "fixture_state",
        "fixture_district_two": "fixture_state_two",
    }
