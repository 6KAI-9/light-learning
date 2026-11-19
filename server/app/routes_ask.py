"""Ask and its kill switch (AI-2, CONTRACTS §6.8). Ask is anonymous: this module never reads a
header, cookie or address, and never stores or logs the question."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from concurrent.futures import TimeoutError as FutureTimeout
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Request
from psycopg.types.json import Jsonb
from pydantic import BaseModel, ConfigDict, StringConstraints

from server.app.ask_logic import ground, records_for
from server.app.ask_provider import AskProvider, ProviderError
from server.app.db import DbConnection
from server.app.deps import DbDep, PackDep, SettingsDep, rate_limited
from server.app.errors import ApiError
from server.app.tokens import AdminDep

router = APIRouter(tags=["ask"])
SWITCH_KEY = "ask_enabled"
_pool = ThreadPoolExecutor(max_workers=8, thread_name_prefix="ask")

Question = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


class AskRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    question: Question
    opportunity_id: Annotated[str, StringConstraints(max_length=100)] | None = None


class AskCitation(BaseModel):
    opportunity_id: str
    eligibility_claim: Literal["says_can_apply", "says_cannot_apply", "no_claim"]
    timing_claim: Literal["says_open", "says_closed", "no_claim"]


class AskResponse(BaseModel):
    outcome: Literal["answered", "no_grounded_answer", "timeout"]
    language: str | None = None
    answer_text: str | None = None
    citations: list[AskCitation] | None = None


class SwitchBody(BaseModel):
    model_config = ConfigDict(extra="forbid")

    enabled: bool


class SwitchState(BaseModel):
    enabled: bool


def switch_is_on(conn: DbConnection) -> bool:
    row = conn.execute("SELECT value FROM app_settings WHERE key = %s", (SWITCH_KEY,)).fetchone()
    return True if row is None else bool(row["value"])


def _provider(request: Request) -> AskProvider | None:
    return request.app.state.ask_provider


@router.get("/v1/ask/status", summary="Is Ask on?", response_model=SwitchState)
def ask_status(request: Request, db: DbDep) -> SwitchState:
    with db.connection() as conn:
        on = switch_is_on(conn)
    return SwitchState(enabled=on and _provider(request) is not None)


@router.put(
    "/v1/admin/ask-switch",
    summary="Turn Ask on or off without a redeploy",
    response_model=SwitchState,
    dependencies=[rate_limited("admin")],
)
def set_switch(body: SwitchBody, db: DbDep, _: AdminDep) -> SwitchState:
    with db.connection() as conn:
        conn.execute(
            "INSERT INTO app_settings (key, value) VALUES (%s, %s)"
            " ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value",
            (SWITCH_KEY, Jsonb(body.enabled)),
        )
    return SwitchState(enabled=body.enabled)


@router.post(
    "/v1/ask",
    summary="Ask a question (anonymous)",
    response_model=AskResponse,
    response_model_exclude_none=True,
    dependencies=[rate_limited("ask")],
)
def ask(
    body: AskRequest, request: Request, db: DbDep, pack: PackDep, settings: SettingsDep
) -> AskResponse:
    """Answers only from the pack's records and always cites them. The request holds the question
    and at most one opportunity ID, nothing that identifies a student."""
    with db.connection() as conn:
        if not switch_is_on(conn):
            raise ApiError(503, "ask_disabled", "Ask is switched off.")
    provider = _provider(request)
    if provider is None or pack is None:
        raise ApiError(503, "service_unavailable", "Ask is not available.")
    records = records_for(pack, body.opportunity_id)
    limit = settings.ask_timeout_seconds
    future = _pool.submit(provider.answer, body.question, records, limit)
    try:
        raw: Any = future.result(timeout=limit)
    except FutureTimeout:
        future.cancel()
        return AskResponse(outcome="timeout")
    except ProviderError as exc:
        raise ApiError(503, "service_unavailable", "Ask is not available.") from exc
    grounded = ground(raw, pack)
    if grounded is None:
        return AskResponse(outcome="no_grounded_answer")
    return AskResponse(outcome="answered", **grounded)
