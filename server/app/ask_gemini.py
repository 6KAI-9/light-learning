"""Google Gemini as Ask's answer provider (ADR-0033): `generateContent` over plain httpx, no SDK.
The key travels in a header, never in the URL, so it cannot land in a request log."""

from __future__ import annotations

import json
from collections.abc import Mapping, Sequence
from typing import Any

import httpx

from server.app.ask_material import material_json
from server.app.ask_provider import (
    ANSWER_SCHEMA,
    MAX_ANSWER_TOKENS,
    SYSTEM_PROMPT,
    ProviderError,
)

# Finish reasons that mean the model declined to answer: the refusal path, not an error.
_REFUSAL_FINISH_REASONS = frozenset(
    {"SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION"}
)


class GeminiProvider:
    def __init__(
        self,
        api_key: str,
        model: str,
        base_url: str = "https://generativelanguage.googleapis.com",
        transport: httpx.BaseTransport | None = None,
    ) -> None:
        self._api_key = api_key
        self._url = f"{base_url.rstrip('/')}/v1beta/models/{model}:generateContent"
        self._transport = transport

    def _request_body(self, question: str, records: Sequence[Mapping[str, Any]]) -> dict[str, Any]:
        material = material_json(question, records)
        return {
            "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
            "contents": [{"role": "user", "parts": [{"text": material}]}],
            "generationConfig": {
                "maxOutputTokens": MAX_ANSWER_TOKENS,
                "responseMimeType": "application/json",
                "responseJsonSchema": ANSWER_SCHEMA,
            },
        }

    def answer(self, question: str, records: Sequence[Mapping[str, Any]], timeout: float) -> Any:
        headers = {"x-goog-api-key": self._api_key, "content-type": "application/json"}
        try:
            with httpx.Client(transport=self._transport, timeout=timeout) as client:
                response = client.post(
                    self._url, headers=headers, json=self._request_body(question, records)
                )
            if response.status_code != 200:
                raise ProviderError(f"provider answered {response.status_code}")
            message = response.json()
        except (httpx.HTTPError, ValueError) as exc:
            raise ProviderError(type(exc).__name__) from exc
        if not isinstance(message, dict):
            return None
        feedback = message.get("promptFeedback")
        if isinstance(feedback, dict) and feedback.get("blockReason"):
            return None
        candidates = message.get("candidates")
        if not isinstance(candidates, list) or not candidates:
            return None
        first = candidates[0]
        if not isinstance(first, dict) or first.get("finishReason") in _REFUSAL_FINISH_REASONS:
            return None
        content = first.get("content")
        parts = content.get("parts", []) if isinstance(content, dict) else []
        text = "".join(
            part.get("text", "")
            for part in parts
            if isinstance(part, dict)
            and not part.get("thought")
            and isinstance(part.get("text", ""), str)
        )
        try:
            return json.loads(text)
        except ValueError:
            return None
