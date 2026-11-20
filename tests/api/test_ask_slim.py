"""The material sent to the answer provider is a slimmed, compact copy of the pack records."""

from __future__ import annotations

import json
from pathlib import Path

import httpx
from api_support import PLAIN_OPPORTUNITY
from ask_support import good_answer

from server.app.ask_gemini import GeminiProvider
from server.app.ask_material import material_json, slim_records
from server.app.ask_provider import AnthropicProvider

PACK = Path(__file__).resolve().parents[2] / "data" / "packs" / "guntur-v3" / "opportunities.json"


def real_records() -> list[dict]:
    data = json.loads(PACK.read_text(encoding="utf-8"))
    return data if isinstance(data, list) else data["opportunities"]


def walk(node):
    if isinstance(node, dict):
        for key, value in node.items():
            yield key, value
            yield from walk(value)
    elif isinstance(node, list):
        for value in node:
            yield from walk(value)


def test_slimming_drops_internal_keys_and_empties_but_keeps_the_content():
    record = {
        "opportunity_id": "opp_x",
        "name_key": "opp.x.name",
        "name_en": "Name",
        "name_official": None,
        "trade_tags": [],
        "verified_by": "A",
        "pack_hash": "abc",
        "source": {"url": "https://u", "quote": "Verbatim quote.", "date_checked": "2026-11-18"},
        "conditions": [
            {
                "condition_id": "c1",
                "group_id": "g1",
                "field_id": "f_income",
                "value": 0,
                "needs_relocation": False,
                "value_2": None,
                "step_key": None,
            }
        ],
    }
    (slim,) = slim_records([record])
    assert slim == {
        "opportunity_id": "opp_x",
        "name_en": "Name",
        "source": {"url": "https://u", "quote": "Verbatim quote.", "date_checked": "2026-11-18"},
        "conditions": [{"field_id": "f_income", "value": 0, "needs_relocation": False}],
    }
    assert record["name_key"] == "opp.x.name"  # the input is not changed


def test_a_group_shared_by_alternatives_keeps_its_group_id():
    cond = lambda cid, gid: {"condition_id": cid, "group_id": gid, "operator": "eq"}  # noqa: E731
    (slim,) = slim_records(
        [{"opportunity_id": "o", "conditions": [cond("a", "g1"), cond("b", "g1"), cond("c", "g2")]}]
    )
    groups = [c.get("group_id") for c in slim["conditions"]]
    assert groups == ["g1", "g1", None]


def test_real_records_keep_opportunity_ids_quotes_and_urls_verbatim():
    records = real_records()
    slim = slim_records(records)
    assert [r["opportunity_id"] for r in slim] == [r["opportunity_id"] for r in records]
    slim_text = json.dumps(slim, ensure_ascii=False)
    for record in records:
        for key in ("benefit_quote", "benefit_source_url", "official_url", "official_text"):
            if record.get(key):
                assert json.dumps(record[key], ensure_ascii=False)[1:-1] in slim_text
        assert record["source"]["quote"] in slim_text and record["source"]["url"] in slim_text
        for cond in record["conditions"]:
            assert cond["source"]["quote"] in slim_text
            assert cond["field_id"] in slim_text


def test_real_records_lose_the_internal_keys_and_all_empties():
    for key, value in walk(slim_records(real_records())):
        assert not key.endswith("_key"), key
        assert key not in {"verified_by", "condition_id", "document_id", "step_id", "timing_id"}
        assert value not in (None, "", [], {}), key


def test_the_slimmed_compact_material_is_much_smaller_than_the_plain_json():
    records = real_records()
    before = len(json.dumps({"question": "q", "records": records}, ensure_ascii=False))
    after = len(material_json("q", records))
    print(f"guntur-v3 material: {before} -> {after} characters")
    assert after < before * 0.8
    assert ", " not in material_json("q", [{"opportunity_id": "o", "a": [1, 2]}])


def test_both_providers_send_the_same_slimmed_material():
    records = [
        {"opportunity_id": PLAIN_OPPORTUNITY, "name_en": "FIXTURE", "name_key": "k", "x": None}
    ]
    seen: dict[str, bytes] = {}

    def anthropic(request: httpx.Request) -> httpx.Response:
        seen["anthropic"] = request.content
        return httpx.Response(
            200, json={"content": [{"type": "text", "text": "{}"}], "stop_reason": "end_turn"}
        )

    def gemini(request: httpx.Request) -> httpx.Response:
        seen["gemini"] = request.content
        return httpx.Response(
            200,
            json={"candidates": [{"content": {"parts": [{"text": json.dumps(good_answer())}]}}]},
        )

    AnthropicProvider("k", "m", transport=httpx.MockTransport(anthropic)).answer("q?", records, 3)
    GeminiProvider("k", "m", transport=httpx.MockTransport(gemini)).answer("q?", records, 3)
    expected = material_json("q?", records)
    a = json.loads(seen["anthropic"])["messages"][0]["content"]
    g = json.loads(seen["gemini"])["contents"][0]["parts"][0]["text"]
    assert a == g == expected
    assert "name_key" not in expected and PLAIN_OPPORTUNITY in expected
