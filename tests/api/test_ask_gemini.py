"""The Gemini answer provider and LLM_PROVIDER selection (ADR-0033). Only Google's HTTP endpoint
is faked (httpx.MockTransport); the provider, the settings and the selection are the real code."""

from __future__ import annotations

import json

import httpx
import pytest
from api_support import PLAIN_OPPORTUNITY
from ask_support import good_answer

from server.app.ask_gemini import GeminiProvider
from server.app.ask_provider import (
    ANSWER_SCHEMA,
    SYSTEM_PROMPT,
    AnthropicProvider,
    ProviderError,
)
from server.app.config import Settings
from server.app.main import _default_provider

KEY = "fixture-gemini-key-never-logged"
QUESTION = "FIXTURE-QUESTION-MARKER can I apply?"
RECORDS = [{"opportunity_id": PLAIN_OPPORTUNITY, "name_en": "FIXTURE Scholarship A"}]


def candidate(parts, finish="STOP"):
    return {"candidates": [{"content": {"role": "model", "parts": parts}, "finishReason": finish}]}


def reply_with(body, status=200):
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["request"] = request
        return httpx.Response(status, json=body)

    return httpx.MockTransport(handler), seen


def provider(
    transport, model="gemini-3.1-flash-lite", base="https://generativelanguage.googleapis.com"
):
    return GeminiProvider(KEY, model, base, transport=transport)


def test_the_request_has_the_gemini_shape_and_the_key_stays_out_of_the_url():
    transport, seen = reply_with(candidate([{"text": json.dumps(good_answer())}]))
    provider(transport).answer(QUESTION, RECORDS, 3.5)
    request = seen["request"]
    assert request.method == "POST"
    assert str(request.url) == (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        "gemini-3.1-flash-lite:generateContent"
    )
    assert request.headers["x-goog-api-key"] == KEY
    assert request.headers["content-type"] == "application/json"
    assert KEY not in str(request.url)
    body = json.loads(request.content)
    assert body["systemInstruction"] == {"parts": [{"text": SYSTEM_PROMPT}]}
    assert body["generationConfig"] == {
        "maxOutputTokens": 1024,
        "responseMimeType": "application/json",
        "responseJsonSchema": ANSWER_SCHEMA,
    }
    assert "thinkingConfig" not in body["generationConfig"]
    (content,) = body["contents"]
    assert content["role"] == "user"
    material = json.loads(content["parts"][0]["text"])
    assert material == {"question": QUESTION, "records": RECORDS}
    assert KEY not in request.content.decode()


def test_a_trailing_slash_on_the_base_url_is_ignored():
    transport, seen = reply_with(candidate([{"text": "{}"}]))
    provider(transport, base="https://example.test/").answer(QUESTION, RECORDS, 3.5)
    assert str(seen["request"].url) == (
        "https://example.test/v1beta/models/gemini-3.1-flash-lite:generateContent"
    )


def test_a_normal_answer_is_parsed():
    transport, _ = reply_with(candidate([{"text": json.dumps(good_answer())}]))
    assert provider(transport).answer(QUESTION, RECORDS, 3.5) == good_answer()


def test_thought_parts_and_signatures_are_skipped():
    parts = [
        {"text": "I should think about this.", "thought": True},
        {"text": json.dumps(good_answer())[:20], "thoughtSignature": "abc"},
        {"text": json.dumps(good_answer())[20:], "thoughtSignature": "def"},
    ]
    transport, _ = reply_with(candidate(parts))
    assert provider(transport).answer(QUESTION, RECORDS, 3.5) == good_answer()


@pytest.mark.parametrize(
    "body",
    [
        {"promptFeedback": {"blockReason": "SAFETY"}},
        {"promptFeedback": {"blockReason": "OTHER"}, **candidate([{"text": "{}"}])},
        {},
        {"candidates": []},
        candidate([{"text": "{}"}], finish="SAFETY"),
        candidate([{"text": "{}"}], finish="PROHIBITED_CONTENT"),
        candidate([{"text": "{}"}], finish="BLOCKLIST"),
        candidate([{"text": "{}"}], finish="SPII"),
        candidate([{"text": "{}"}], finish="RECITATION"),
    ],
)
def test_blocks_and_refusals_return_none(body):
    transport, _ = reply_with(body)
    assert provider(transport).answer(QUESTION, RECORDS, 3.5) is None


def test_unparseable_or_empty_text_returns_none():
    prose, _ = reply_with(candidate([{"text": "Sorry, here is prose."}]))
    empty, _ = reply_with(candidate([{"text": "x", "thought": True}]))
    assert provider(prose).answer(QUESTION, RECORDS, 3.5) is None
    assert provider(empty).answer(QUESTION, RECORDS, 3.5) is None


@pytest.mark.parametrize("status", [400, 403, 429, 500, 503])
def test_a_non_200_raises_without_key_or_question(status):
    transport, _ = reply_with({"error": {"message": f"{KEY} {QUESTION}"}}, status=status)
    with pytest.raises(ProviderError) as caught:
        provider(transport).answer(QUESTION, RECORDS, 3.5)
    assert str(caught.value) == f"provider answered {status}"
    assert KEY not in str(caught.value)
    assert "FIXTURE-QUESTION-MARKER" not in str(caught.value)


def test_transport_errors_and_bad_json_raise_with_only_the_type_name():
    def refuse(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError(f"cannot reach {request.url} {KEY} {QUESTION}")

    with pytest.raises(ProviderError) as refused:
        provider(httpx.MockTransport(refuse)).answer(QUESTION, RECORDS, 3.5)
    assert str(refused.value) == "ConnectError"

    garbage = httpx.MockTransport(lambda request: httpx.Response(200, content=b"<html>"))
    with pytest.raises(ProviderError) as bad:
        provider(garbage).answer(QUESTION, RECORDS, 3.5)
    assert KEY not in str(bad.value)
    assert "FIXTURE-QUESTION-MARKER" not in str(bad.value)


def test_settings_default_to_anthropic_when_unset():
    settings = Settings.from_env({"LLM_API_KEY": KEY})
    assert settings.llm_provider == "anthropic"
    assert settings.llm_model == "claude-haiku-5-5"
    assert settings.llm_base_url == "https://api.anthropic.com"


def test_settings_default_per_provider_for_gemini():
    settings = Settings.from_env({"LLM_PROVIDER": "gemini", "LLM_API_KEY": KEY})
    assert settings.llm_provider == "gemini"
    assert settings.llm_model == "gemini-3.1-flash-lite"
    assert settings.llm_base_url == "https://generativelanguage.googleapis.com"


def test_explicit_model_and_base_url_override_the_provider_defaults():
    settings = Settings.from_env(
        {
            "LLM_PROVIDER": "gemini",
            "LLM_MODEL": "gemini-other",
            "LLM_BASE_URL": "https://proxy.example.test",
        }
    )
    assert settings.llm_model == "gemini-other"
    assert settings.llm_base_url == "https://proxy.example.test"
    anthropic = Settings.from_env({"LLM_PROVIDER": "anthropic", "LLM_MODEL": "claude-x"})
    assert anthropic.llm_model == "claude-x"


def test_an_invalid_llm_provider_fails_loudly_without_the_key():
    with pytest.raises(ValueError) as caught:
        Settings.from_env({"LLM_PROVIDER": "openai", "LLM_API_KEY": KEY})
    assert "LLM_PROVIDER" in str(caught.value)
    assert KEY not in str(caught.value)


def test_the_default_provider_follows_llm_provider():
    gemini = _default_provider(Settings.from_env({"LLM_PROVIDER": "gemini", "LLM_API_KEY": KEY}))
    assert isinstance(gemini, GeminiProvider)
    claude = _default_provider(Settings.from_env({"LLM_API_KEY": KEY}))
    assert isinstance(claude, AnthropicProvider)
    assert _default_provider(Settings.from_env({"LLM_PROVIDER": "gemini"})) is None
