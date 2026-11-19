"""Strict shapes of sync events (CONTRACTS §5.1–§5.4). Anything not listed here is refused."""

from __future__ import annotations

import re
import unicodedata
from datetime import datetime
from typing import Annotated, Any, Literal

from pydantic import (
    AfterValidator,
    AwareDatetime,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    StringConstraints,
    ValidationError,
)

UUID4_PATTERN = r"^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$"
_INSTANT = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})$")
_NAME_PUNCTUATION = frozenset(" .'-")
_MAX_SEQ = 2**53 - 1

Uuid4 = Annotated[str, StringConstraints(pattern=UUID4_PATTERN)]
OpportunityId = Annotated[str, StringConstraints(pattern=r"^opp_[a-z0-9_]+$", max_length=120)]
ClassCode = Annotated[str, StringConstraints(pattern=r"^[0-9]{6}$")]
NoticeKey = Annotated[str, StringConstraints(pattern=r"^consent\.[a-z_]+\.notice$", max_length=80)]
StepKey = Annotated[
    str, StringConstraints(pattern=r"^cond\.cond_[a-z0-9_]+\.step$", max_length=140)
]
Count = Annotated[int, Field(ge=0, le=1_000_000)]


def _parse_instant(value: Any) -> datetime:
    if not isinstance(value, str) or not _INSTANT.match(value):
        raise ValueError("not an instant with an offset")
    return datetime.fromisoformat(value)


def _check_first_name(value: str) -> str:
    """Letters and name punctuation only, so no ID or code can travel in this field."""
    allowed = all(unicodedata.category(ch)[0] in "LM" or ch in _NAME_PUNCTUATION for ch in value)
    has_letter = any(unicodedata.category(ch)[0] == "L" for ch in value)
    if not (allowed and has_letter) or value != value.strip():
        raise ValueError("not a first name")
    return value


Instant = Annotated[AwareDatetime, BeforeValidator(_parse_instant)]
FirstName = Annotated[str, Field(min_length=1, max_length=40), AfterValidator(_check_first_name)]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, frozen=True)


class ClassJoined(Strict):
    class_code: ClassCode
    first_name: FirstName


class Counts(Strict):
    eligible: Count
    near: Count
    need_info: Count
    not_eligible: Count


class ProgressSnapshot(Strict):
    journey_stage: Literal["discover", "learn", "apply", "family"]
    counts: Counts
    applied_total: Count
    near_gap_stuck: bool
    last_active_at: Instant


class ConsentRecorded(Strict):
    level: Literal["none", "basic", "full"]
    notice_key: NoticeKey


class Gap(Strict):
    fix_type: Literal["document", "action", "wait", "exam"]
    step_key: StepKey

    @property
    def condition_id(self) -> str:
        return self.step_key.split(".")[1]


class OpportunityResult(Strict):
    opportunity_id: OpportunityId
    status: Literal["eligible", "near", "need_info"]
    gaps: list[Gap] = Field(max_length=20)


class OpportunityResultCleared(Strict):
    opportunity_id: OpportunityId


class OpportunityApplied(Strict):
    opportunity_id: OpportunityId
    applied: bool


Payload = (
    ClassJoined
    | ProgressSnapshot
    | ConsentRecorded
    | OpportunityResult
    | OpportunityResultCleared
    | OpportunityApplied
)

PAYLOAD_MODELS: dict[str, type[Strict]] = {
    "class_joined": ClassJoined,
    "progress_snapshot": ProgressSnapshot,
    "consent_recorded": ConsentRecorded,
    "opportunity_result": OpportunityResult,
    "opportunity_result_cleared": OpportunityResultCleared,
    "opportunity_applied": OpportunityApplied,
}


class Envelope(Strict):
    event_id: Uuid4
    profile_id: Uuid4
    type: str
    seq: Annotated[int, Field(ge=0, le=_MAX_SEQ)]
    occurred_at: Instant
    schema_version: Literal[1]
    payload: dict[str, Any]


class ParsedEvent(BaseModel):
    model_config = ConfigDict(frozen=True, arbitrary_types_allowed=True)

    envelope: Envelope
    payload: Any


def parse_event(raw: dict[str, Any]) -> ParsedEvent | None:
    """The validated event, or None if anything about it is not allowed."""
    try:
        envelope = Envelope.model_validate(raw)
        model = PAYLOAD_MODELS.get(envelope.type)
        if model is None:
            return None
        return ParsedEvent(envelope=envelope, payload=model.model_validate(envelope.payload))
    except ValidationError:
        return None
