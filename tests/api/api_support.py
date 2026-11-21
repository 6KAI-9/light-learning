"""Builders and inspection helpers for the API tests. All values are clearly fake."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta, timezone
from typing import Any

import psycopg
from fastapi.testclient import TestClient
from psycopg import sql

IST = timezone(timedelta(hours=5, minutes=30))
START = datetime(2026, 11, 20, 9, 0, tzinfo=IST)
DEMO_CLOCK = datetime(2026, 11, 23, 11, 0, tzinfo=IST)

SIGNING_KEY = "fixture-token-signing-key-that-is-long-enough"
DEMO_PASSWORD = "fixture-demo-password"
ADMIN_PASSWORD = "fixture-admin-password"
TEACHER_USERNAME = "fixture_teacher"
TEACHER_PASSWORD = "fixture-teacher-password"
TEACHER_CLASS = "123456"
OTHER_CLASS = "654321"
DEMO_CLASS = "000000"
FIXTURE_DISTRICT = "fixture_district_one"

PLAIN_OPPORTUNITY = "opp_fixture_a"
PLAIN_CONDITION = "cond_fixture_a1"
FLAGGED_OPPORTUNITY = "opp_fixture_h"
FLAGGED_CONDITION = "cond_fixture_h1"

FIXTURE_OPPORTUNITIES: list[dict[str, Any]] = [
    {
        "opportunity_id": PLAIN_OPPORTUNITY,
        "name_en": "FIXTURE Scholarship A",
        "sensitive": False,
        "sensitive_reasons": [],
        "benefit_text": "FIXTURE amount",
        "official_text": "FIXTURE QUOTE: Scholarship A is open to fixture students.",
        "conditions": [{"condition_id": PLAIN_CONDITION, "group_id": "grp_fixture_a1"}],
        "timing_rows": [],
    },
    {
        "opportunity_id": FLAGGED_OPPORTUNITY,
        "name_en": "FIXTURE Scholarship H",
        "sensitive": True,
        "sensitive_reasons": ["income"],
        "benefit_text": "FIXTURE amount",
        "official_text": "FIXTURE QUOTE: Scholarship H has a fixture income rule.",
        "conditions": [{"condition_id": FLAGGED_CONDITION, "group_id": "grp_fixture_h1"}],
        "timing_rows": [],
    },
]

ZERO_COUNTS = {"eligible": 0, "near": 0, "need_info": 0, "not_eligible": 0}


class MovableClock:
    """The injected server clock, moved by hand."""

    def __init__(self, start: datetime) -> None:
        self.current = start

    def now(self) -> datetime:
        return self.current

    def advance(self, delta: timedelta) -> None:
        self.current += delta


class Phone:
    """One student's profile: makes events the way the phone does (CONTRACTS §5.1)."""

    def __init__(self, first_name: str = "Asha", at: datetime = START) -> None:
        self.profile_id = str(uuid.uuid4())
        self.first_name = first_name
        self.seq = 0
        self.at = at

    def event(self, event_type: str, payload: dict[str, Any], **overrides: Any) -> dict[str, Any]:
        self.seq += 1
        event = {
            "event_id": str(uuid.uuid4()),
            "profile_id": self.profile_id,
            "type": event_type,
            "seq": self.seq,
            "occurred_at": self.at.isoformat(),
            "schema_version": 1,
            "payload": payload,
        }
        event.update(overrides)
        return event

    def join(self, class_code: str = TEACHER_CLASS, **overrides: Any) -> dict[str, Any]:
        payload = {"class_code": class_code, "first_name": self.first_name}
        return self.event("class_joined", payload, **overrides)

    def snapshot(self, **fields: Any) -> dict[str, Any]:
        payload = {
            "journey_stage": "discover",
            "counts": dict(ZERO_COUNTS),
            "applied_total": 0,
            "near_gap_stuck": False,
            "last_active_at": self.at.isoformat(),
        }
        payload.update(fields)
        return self.event("progress_snapshot", payload)

    def consent(self, level: str, **overrides: Any) -> dict[str, Any]:
        payload = {"level": level, "notice_key": f"consent.{level}.notice"}
        return self.event("consent_recorded", payload, **overrides)

    def result(
        self,
        opportunity_id: str = PLAIN_OPPORTUNITY,
        status: str = "near",
        gaps: list[dict[str, str]] | None = None,
    ) -> dict[str, Any]:
        payload = {"opportunity_id": opportunity_id, "status": status, "gaps": gaps or []}
        return self.event("opportunity_result", payload)

    def cleared(self, opportunity_id: str = PLAIN_OPPORTUNITY) -> dict[str, Any]:
        return self.event("opportunity_result_cleared", {"opportunity_id": opportunity_id})

    def applied(self, opportunity_id: str = PLAIN_OPPORTUNITY, applied: bool = True) -> dict:
        return self.event(
            "opportunity_applied", {"opportunity_id": opportunity_id, "applied": applied}
        )


def gap(condition_id: str = PLAIN_CONDITION, fix_type: str = "document") -> dict[str, str]:
    return {"fix_type": fix_type, "step_key": f"cond.{condition_id}.step"}


def post_events(client: TestClient, phone: Phone, *events: dict[str, Any]):
    return client.post("/v1/sync", json={"profile_id": phone.profile_id, "events": list(events)})


def send(client: TestClient, phone: Phone, *events: dict[str, Any]) -> list[dict[str, Any]]:
    response = post_events(client, phone, *events)
    assert response.status_code == 200, response.text
    return response.json()["results"]


def outcomes(results: list[dict[str, Any]]) -> list[str]:
    return [r["code"] if r["result"] == "rejected" else r["result"] for r in results]


def count(client: TestClient, table: str) -> int:
    query = sql.SQL("SELECT count(*) AS n FROM {}").format(sql.Identifier(table))
    with client.app.state.db.connection() as conn:
        return conn.execute(query).fetchone()["n"]


def count_real_students(client: TestClient) -> int:
    """Students outside the seeded demo class."""
    with client.app.state.db.connection() as conn:
        row = conn.execute(
            "SELECT count(*) AS n FROM students WHERE class_code <> %s", (DEMO_CLASS,)
        ).fetchone()
    return row["n"]


def dump_database(database_url: str) -> str:
    """Every row of every table as text, so a test can prove a value is nowhere."""
    rows: list[str] = []
    with psycopg.connect(database_url) as conn:
        tables = conn.execute(
            "SELECT tablename FROM pg_tables WHERE schemaname = 'public'"
        ).fetchall()
        for (table,) in tables:
            query = sql.SQL("SELECT to_jsonb(t)::text FROM {} t").format(sql.Identifier(table))
            rows.extend(row[0] for row in conn.execute(query).fetchall())
    return "\n".join(rows)


def utc_text(moment: datetime) -> str:
    return moment.astimezone(UTC).isoformat()
