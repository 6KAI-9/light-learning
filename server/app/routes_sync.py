"""POST /v1/sync (CONTRACTS §6.4)."""

from __future__ import annotations

import re
from typing import Any, Literal

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field

from server.app.deps import ClockDep, DbDep, PackDep, rate_limited
from server.app.errors import ApiError
from server.app.sync_events import UUID4_PATTERN, Uuid4
from server.app.sync_store import process_event

router = APIRouter(prefix="/v1", tags=["sync"])
_UUID4 = re.compile(UUID4_PATTERN)


class SyncRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    profile_id: Uuid4
    events: list[dict[str, Any]] = Field(
        min_length=1,
        max_length=100,
        description="Events for this profile, in `seq` order. See CONTRACTS §5.",
    )


class SyncResult(BaseModel):
    event_id: str
    result: Literal["accepted", "duplicate", "rejected"]
    code: (
        Literal[
            "unknown_class_code",
            "not_in_class",
            "consent_required",
            "full_consent_required",
            "unknown_opportunity",
            "invalid_event",
        ]
        | None
    ) = None
    retryable: bool | None = None


class SyncResponse(BaseModel):
    results: list[SyncResult]


def _check_identity(body: SyncRequest) -> None:
    """Every event must name itself and this profile, or no result could be reported for it."""
    details = []
    for index, event in enumerate(body.events):
        event_id = event.get("event_id")
        if not (isinstance(event_id, str) and _UUID4.match(event_id)):
            details.append({"field": f"events.{index}.event_id", "issue": "invalid"})
        if event.get("profile_id") != body.profile_id:
            details.append({"field": f"events.{index}.profile_id", "issue": "mismatch"})
    if details:
        raise ApiError(422, "invalid_request", "The request is not valid.", details)


@router.post(
    "/sync",
    summary="Send a profile's events",
    response_model_exclude_none=True,
    dependencies=[rate_limited("sync")],
)
def sync(body: SyncRequest, db: DbDep, pack: PackDep, clock: ClockDep) -> SyncResponse:
    """Idempotent on `event_id`. Each event is handled on its own, in the order sent."""
    _check_identity(body)
    with db.connection() as conn:
        outcomes = [process_event(conn, pack, clock, event) for event in body.events]
    return SyncResponse(
        results=[
            SyncResult(event_id=o.event_id, result=o.result, code=o.code, retryable=o.retryable)
            for o in outcomes
        ]
    )
