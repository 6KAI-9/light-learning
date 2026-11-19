"""A scripted answer provider for the Ask tests. It stands in for the LLM only; the Ask route,
grounding, structure checks, timeout and kill switch are the real code."""

from __future__ import annotations

import time
from collections.abc import Mapping, Sequence
from typing import Any

from api_support import PLAIN_OPPORTUNITY

QUESTION = "FIXTURE-QUESTION-MARKER can I apply for scholarship A?"


def good_answer(**overrides: Any) -> dict[str, Any]:
    answer: dict[str, Any] = {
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
    answer.update(overrides)
    return answer


def citation(opportunity_id: str, eligibility: str = "no_claim", timing: str = "no_claim") -> dict:
    return {
        "opportunity_id": opportunity_id,
        "eligibility_claim": eligibility,
        "timing_claim": timing,
    }


class ScriptedProvider:
    def __init__(self, reply: Any = None, delay: float = 0.0, error: Exception | None = None):
        self.reply = good_answer() if reply is None else reply
        self.delay = delay
        self.error = error
        self.calls: list[tuple[str, list[dict[str, Any]], float]] = []

    def answer(self, question: str, records: Sequence[Mapping[str, Any]], timeout: float) -> Any:
        self.calls.append((question, [dict(r) for r in records], timeout))
        if self.delay:
            time.sleep(self.delay)
        if self.error is not None:
            raise self.error
        return self.reply
