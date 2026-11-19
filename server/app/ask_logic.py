"""Grounding for Ask (CONTRACTS §6.8): only what fits the structure and the pack is shown."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, StrictStr, ValidationError

from server.app.packs import Pack

ANSWER_TEXT_LIMIT = 2000


class Citation(BaseModel):
    model_config = ConfigDict(extra="forbid")

    opportunity_id: StrictStr
    eligibility_claim: Literal["says_can_apply", "says_cannot_apply", "no_claim"]
    timing_claim: Literal["says_open", "says_closed", "no_claim"]


class Draft(BaseModel):
    model_config = ConfigDict(extra="forbid")

    language: StrictStr = Field(pattern=r"^[a-z]{2,3}$")
    answer_text: StrictStr = Field(min_length=1, max_length=ANSWER_TEXT_LIMIT)
    citations: list[Citation] = Field(min_length=1)


def records_for(pack: Pack, opportunity_id: str | None) -> list[dict[str, Any]]:
    """The pack records the provider may answer from. An unknown ID is ignored."""
    chosen = pack.opportunities.get(opportunity_id) if opportunity_id else None
    selected = [chosen] if chosen else list(pack.opportunities.values())
    return [dict(o.record) for o in selected]


def ground(raw: Any, pack: Pack) -> dict[str, Any] | None:
    """The answer to show, or None. Anything outside the structure is discarded, and citations
    to opportunities that are not in the pack are dropped."""
    try:
        draft = Draft.model_validate(raw)
    except ValidationError:
        return None
    citations = [c for c in draft.citations if c.opportunity_id in pack.opportunities]
    if not citations:
        return None
    return {
        "language": draft.language,
        "answer_text": draft.answer_text,
        "citations": [c.model_dump() for c in citations],
    }
