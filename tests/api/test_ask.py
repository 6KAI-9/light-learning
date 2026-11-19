"""Ask: anonymous, grounded in the pack, with a timeout and a kill switch (AI-2, CONTRACTS §6.8)."""

from __future__ import annotations

import json
import logging
from dataclasses import replace

import httpx
import pytest
from api_support import (
    ADMIN_PASSWORD,
    FLAGGED_OPPORTUNITY,
    PLAIN_OPPORTUNITY,
    TEACHER_PASSWORD,
    TEACHER_USERNAME,
    count,
    dump_database,
)
from ask_support import QUESTION, ScriptedProvider, citation, good_answer
from fastapi.testclient import TestClient
from test_teacher import auth

from server.app.accounts import create_teacher
from server.app.ask_provider import AnthropicProvider, ProviderError
from server.app.config import Settings
from server.app.main import create_app

KEY = "fixture-llm-key-never-logged"


def build(settings, clock, provider):
    client = TestClient(create_app(settings, clock=clock, ask_provider=provider))
    client.__enter__()
    return client


@pytest.fixture
def make_ask(full_settings, clock):
    clients = []

    def _make(provider=None, **changes):
        provider = ScriptedProvider() if provider is None else provider
        client = build(replace(full_settings, **changes), clock, provider)
        clients.append(client)
        return client, provider

    yield _make
    for client in clients:
        client.__exit__(None, None, None)


def ask(client, question=QUESTION, **extra):
    return client.post("/v1/ask", json={"question": question, **extra})


def admin(client):
    return auth(client, username="admin", password=ADMIN_PASSWORD)


# ---- row 22: grounded, cited, anonymous -------------------------------------------------


def test_row_22_a_grounded_answer_cites_a_pack_opportunity(make_ask):
    client, _ = make_ask()

    response = ask(client)

    assert response.status_code == 200
    assert response.json() == {
        "outcome": "answered",
        "language": "en",
        "answer_text": "FIXTURE answer from the record.",
        "citations": [
            {
                "opportunity_id": PLAIN_OPPORTUNITY,
                "eligibility_claim": "says_can_apply",
                "timing_claim": "no_claim",
            }
        ],
    }


def test_row_22_ask_needs_no_sign_in(make_ask):
    client, _ = make_ask()

    assert ask(client).status_code == 200


@pytest.mark.parametrize(
    "extra",
    [
        {"profile_id": "6f1d2c3e-8a4b-4c5d-9e6f-0a1b2c3d4e5f"},
        {"class_code": "123456"},
        {"device_id": "x"},
        {"language": "hi"},
        {"profile": {"caste": "x"}},
    ],
)
def test_row_22_a_request_with_any_extra_field_is_refused(make_ask, extra):
    client, provider = make_ask()

    response = ask(client, **extra)

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "invalid_request"
    assert provider.calls == []
    assert "6f1d2c3e" not in response.text


def test_row_22_the_provider_gets_only_the_question_and_pack_records(make_ask):
    client, provider = make_ask()

    ask(client)

    question, records, _ = provider.calls[0]
    assert question == QUESTION
    assert {r["opportunity_id"] for r in records} == {PLAIN_OPPORTUNITY, FLAGGED_OPPORTUNITY}
    assert all("FIXTURE" in json.dumps(r) for r in records)


def test_row_22_a_known_opportunity_id_narrows_the_records(make_ask):
    client, provider = make_ask()

    ask(client, opportunity_id=PLAIN_OPPORTUNITY)

    assert [r["opportunity_id"] for r in provider.calls[0][1]] == [PLAIN_OPPORTUNITY]


def test_row_22_an_unknown_opportunity_id_in_the_request_is_ignored(make_ask):
    client, provider = make_ask()

    response = ask(client, opportunity_id="opp_invented")

    assert response.status_code == 200
    assert len(provider.calls[0][1]) == 2


def test_row_22_an_invented_citation_is_dropped_and_real_ones_kept(make_ask):
    reply = good_answer(
        citations=[citation("opp_invented", "says_can_apply"), citation(PLAIN_OPPORTUNITY)]
    )
    client, _ = make_ask(ScriptedProvider(reply))

    body = ask(client).json()

    assert body["outcome"] == "answered"
    assert [c["opportunity_id"] for c in body["citations"]] == [PLAIN_OPPORTUNITY]


def test_row_22_an_answer_citing_only_invented_opportunities_is_not_shown(make_ask):
    client, _ = make_ask(ScriptedProvider(good_answer(citations=[citation("opp_invented")])))

    response = ask(client)

    assert response.status_code == 200
    assert response.json() == {"outcome": "no_grounded_answer"}


@pytest.mark.parametrize(
    "reply",
    [
        "just some text",
        None,
        [],
        {},
        good_answer(answer_text=None),
        good_answer(answer_text=""),
        good_answer(answer_text=5),
        good_answer(answer_text="x" * 3000),
        good_answer(language="English please"),
        good_answer(citations=[]),
        good_answer(citations="opp_fixture_a"),
        good_answer(citations=[citation(PLAIN_OPPORTUNITY, "says_maybe")]),
        good_answer(citations=[citation(PLAIN_OPPORTUNITY, "no_claim", "says_soon")]),
        good_answer(citations=[{"opportunity_id": PLAIN_OPPORTUNITY}]),
        good_answer(citations=[{**citation(PLAIN_OPPORTUNITY), "extra": 1}]),
        good_answer(citations=[citation(7)]),
        {**good_answer(), "profile_note": "extra top-level field"},
    ],
    ids=lambda r: type(r).__name__ + ":" + str(r)[:40],
)
def test_row_22_an_answer_outside_the_structure_is_discarded(make_ask, reply):
    provider = ScriptedProvider(reply)
    provider.reply = reply
    client, _ = make_ask(provider)

    response = ask(client)

    assert response.status_code == 200
    assert response.json() == {"outcome": "no_grounded_answer"}


@pytest.mark.parametrize("question", ["", "   ", "x" * 501])
def test_row_22_a_question_must_be_1_to_500_characters(make_ask, question):
    client, provider = make_ask()

    response = ask(client, question)

    assert response.status_code == 422
    assert provider.calls == []
    assert "xxxxx" not in response.text


def test_row_22_a_500_character_question_is_accepted(make_ask):
    client, _ = make_ask()

    assert ask(client, "q" * 500).status_code == 200


def test_row_22_the_question_is_not_stored_or_logged(make_ask, database_url, caplog):
    client, _ = make_ask()
    tables_before = {t: count(client, t) for t in ("students", "sync_events", "app_settings")}

    with caplog.at_level(logging.DEBUG):
        ask(client)
        ask(client, "bad", profile_id="x")

    assert "FIXTURE-QUESTION-MARKER" not in dump_database(database_url)
    assert "FIXTURE-QUESTION-MARKER" not in caplog.text
    assert {t: count(client, t) for t in tables_before} == tables_before


def test_row_22_an_invalid_question_error_does_not_echo_it(make_ask):
    client, _ = make_ask()

    response = client.post("/v1/ask", json={"question": 12345})

    assert response.status_code == 422
    assert "12345" not in response.text


# ---- row 23: timeout, saved answer, kill switch ---------------------------------------------


def test_row_23_a_slow_provider_gives_the_timeout_outcome(make_ask):
    client, _ = make_ask(ScriptedProvider(delay=1.0), ask_timeout_seconds=0.2)

    response = ask(client)

    assert response.status_code == 200
    assert response.json() == {"outcome": "timeout"}


def test_row_23_the_default_stop_is_3_5_seconds():
    assert Settings().ask_timeout_seconds == 3.5


def test_row_23_the_provider_is_told_the_time_limit(make_ask):
    client, provider = make_ask(ask_timeout_seconds=2.5)

    ask(client)

    assert provider.calls[0][2] == 2.5


def test_row_23_a_provider_failure_is_503_for_the_saved_answer(make_ask):
    client, _ = make_ask(ScriptedProvider(error=ProviderError("down")))

    response = ask(client)

    assert response.status_code == 503
    assert response.json()["error"]["code"] == "service_unavailable"


def test_row_23_ask_is_on_by_default(make_ask):
    client, _ = make_ask()

    assert client.get("/v1/ask/status").json() == {"enabled": True}


def test_row_23_the_kill_switch_turns_ask_off_and_on_without_a_redeploy(make_ask):
    client, provider = make_ask()
    headers = admin(client)

    off = client.put("/v1/admin/ask-switch", json={"enabled": False}, headers=headers)

    assert off.status_code == 200
    assert off.json() == {"enabled": False}
    assert client.get("/v1/ask/status").json() == {"enabled": False}
    refused = ask(client)
    assert refused.status_code == 503
    assert refused.json()["error"]["code"] == "ask_disabled"
    assert provider.calls == []

    client.put("/v1/admin/ask-switch", json={"enabled": True}, headers=headers)
    assert ask(client).status_code == 200


def test_row_23_the_switch_is_kept_in_the_database_so_a_new_process_sees_it(
    make_ask, full_settings, clock
):
    first, _ = make_ask()
    first.put("/v1/admin/ask-switch", json={"enabled": False}, headers=admin(first))

    second, _ = make_ask()

    assert second.get("/v1/ask/status").json() == {"enabled": False}
    assert ask(second).json()["error"]["code"] == "ask_disabled"


def test_row_23_only_the_admin_can_flip_the_switch(make_ask):
    client, _ = make_ask()
    with client.app.state.db.connection() as conn:
        create_teacher(conn, TEACHER_USERNAME, TEACHER_PASSWORD)
    url = "/v1/admin/ask-switch"

    assert client.put(url, json={"enabled": False}).status_code == 401
    assert client.put(url, json={"enabled": False}, headers=auth(client)).status_code == 403
    assert client.get("/v1/ask/status").json() == {"enabled": True}


def test_row_23_the_switch_refuses_other_fields(make_ask):
    client, _ = make_ask()

    response = client.put(
        "/v1/admin/ask-switch", json={"enabled": False, "x": 1}, headers=admin(client)
    )

    assert response.status_code == 422


def test_row_23_without_a_provider_ask_is_503_and_reports_off(full_settings, clock):
    client = build(full_settings, clock, None)
    try:
        response = ask(client)
        assert response.status_code == 503
        assert response.json()["error"]["code"] == "service_unavailable"
        assert client.get("/v1/ask/status").json() == {"enabled": False}
    finally:
        client.__exit__(None, None, None)


def test_row_23_without_a_pack_ask_is_503(full_settings, clock):
    settings = replace(full_settings, pack_dir=None)
    client = build(settings, clock, ScriptedProvider())
    try:
        response = ask(client)
        assert response.status_code == 503
        assert response.json()["error"]["code"] == "service_unavailable"
    finally:
        client.__exit__(None, None, None)


# ---- settings and the Anthropic provider (the HTTP boundary is faked, nothing else) ----------


def test_row_22_settings_read_the_key_and_model_from_the_contract_names():
    settings = Settings.from_env({"LLM_API_KEY": KEY, "LLM_MODEL": "claude-test-model"})

    assert settings.llm_api_key == KEY
    assert settings.llm_model == "claude-test-model"
    assert settings.llm_base_url == "https://api.anthropic.com"
    assert Settings.from_env({}).llm_api_key is None
    assert Settings.from_env({}).llm_model == "claude-haiku-5-5"
    assert KEY not in repr(settings)


def test_row_22_settings_ignore_the_old_anthropic_names():
    settings = Settings.from_env({"ANTHROPIC_API_KEY": KEY, "ASK_MODEL": "claude-other"})

    assert settings.llm_api_key is None
    assert settings.llm_model == "claude-haiku-5-5"


def reply_with(content, status=200, stop_reason="end_turn"):
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["request"] = request
        return httpx.Response(status, json={"content": content, "stop_reason": stop_reason})

    return httpx.MockTransport(handler), seen


RECORDS = [{"opportunity_id": PLAIN_OPPORTUNITY, "name_en": "FIXTURE Scholarship A"}]


def test_row_22_the_anthropic_request_has_the_current_shape():
    text = json.dumps(good_answer())
    transport, seen = reply_with([{"type": "text", "text": text}])
    provider = AnthropicProvider(KEY, "claude-haiku-5-5", transport=transport)

    result = provider.answer(QUESTION, RECORDS, 3.5)

    request = seen["request"]
    body = json.loads(request.content)
    assert request.method == "POST"
    assert str(request.url) == "https://api.anthropic.com/v1/messages"
    assert request.headers["x-api-key"] == KEY
    assert request.headers["anthropic-version"] == "2023-06-01"
    assert body["model"] == "claude-haiku-5-5"
    assert body["max_tokens"] >= 256
    assert not {"temperature", "top_p", "top_k"} & body.keys()
    assert [m["role"] for m in body["messages"]] == ["user"]
    assert "FIXTURE-QUESTION-MARKER" in json.dumps(body["messages"])
    assert PLAIN_OPPORTUNITY in json.dumps(body["messages"])
    assert result == good_answer()


def test_row_22_the_anthropic_reply_skips_thinking_blocks():
    transport, _ = reply_with(
        [
            {"type": "thinking", "thinking": ""},
            {"type": "text", "text": json.dumps(good_answer())},
        ]
    )

    assert (
        AnthropicProvider(KEY, "m", transport=transport).answer("q", RECORDS, 3.5) == good_answer()
    )


def test_row_22_a_refusal_or_non_json_reply_gives_nothing_usable():
    refused, _ = reply_with([], stop_reason="refusal")
    prose, _ = reply_with([{"type": "text", "text": "I think you can apply."}])

    assert AnthropicProvider(KEY, "m", transport=refused).answer("q", RECORDS, 3.5) is None
    assert AnthropicProvider(KEY, "m", transport=prose).answer("q", RECORDS, 3.5) is None


@pytest.mark.parametrize("status", [401, 429, 500, 529])
def test_row_23_an_anthropic_error_is_a_provider_error_without_the_key(status):
    transport, _ = reply_with([], status=status)

    with pytest.raises(ProviderError) as caught:
        AnthropicProvider(KEY, "m", transport=transport).answer("q", RECORDS, 3.5)

    assert KEY not in str(caught.value)


def test_row_23_a_network_failure_is_a_provider_error():
    def handler(request):
        raise httpx.ConnectError("down", request=request)

    with pytest.raises(ProviderError):
        AnthropicProvider(KEY, "m", transport=httpx.MockTransport(handler)).answer(
            "q", RECORDS, 3.5
        )
