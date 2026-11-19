"""Apply sync events to the database (CONTRACTS §5.4, §5.5, §6.4).

Each event runs in its own transaction, serialised per profile. The server decides what may be
stored from its own pack and its own record of consent; it never trusts the phone.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from psycopg.types.json import Jsonb

from server.app.clock import Clock
from server.app.db import DbConnection, Row
from server.app.demo import SEED_PROFILE_ID
from server.app.packs import Opportunity, Pack
from server.app.sync_events import (
    ClassJoined,
    ConsentRecorded,
    Envelope,
    OpportunityApplied,
    OpportunityResult,
    OpportunityResultCleared,
    ParsedEvent,
    ProgressSnapshot,
    parse_event,
)

_RETRYABLE = {"not_in_class"}


@dataclass(frozen=True)
class EventOutcome:
    event_id: str
    result: str
    code: str | None = None
    retryable: bool | None = None


class _Rejected(Exception):
    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


class _Duplicate(Exception):
    pass


def process_event(
    conn: DbConnection, pack: Pack | None, clock: Clock, raw: dict[str, Any]
) -> EventOutcome:
    """Handle one event. A rejection rolls back, so rejected content is never stored."""
    event_id = raw["event_id"]
    try:
        with conn.transaction():
            conn.execute(
                "SELECT pg_advisory_xact_lock(hashtextextended(%s, 0))", (raw["profile_id"],)
            )
            if _already_accepted(conn, event_id):
                raise _Duplicate
            event = parse_event(raw)
            if event is None or event.envelope.profile_id == SEED_PROFILE_ID:
                raise _Rejected("invalid_event")
            _record(conn, event.envelope, clock)
            _apply(conn, pack, event)
            _touch(conn, event.envelope.profile_id, clock)
    except _Duplicate:
        return EventOutcome(event_id, "duplicate")
    except _Rejected as rejected:
        retryable = rejected.code in _RETRYABLE
        return EventOutcome(event_id, "rejected", rejected.code, retryable)
    return EventOutcome(event_id, "accepted")


def _already_accepted(conn: DbConnection, event_id: str) -> bool:
    row = conn.execute("SELECT 1 AS hit FROM sync_events WHERE event_id = %s", (event_id,))
    return row.fetchone() is not None


def _record(conn: DbConnection, envelope: Envelope, clock: Clock) -> None:
    inserted = conn.execute(
        """
        INSERT INTO sync_events (event_id, profile_id, type, seq, occurred_at, received_at)
        VALUES (%s, %s, %s, %s, %s, %s)
        ON CONFLICT (event_id) DO NOTHING
        RETURNING event_id
        """,
        (
            envelope.event_id,
            envelope.profile_id,
            envelope.type,
            envelope.seq,
            envelope.occurred_at,
            clock.now(),
        ),
    ).fetchone()
    if inserted is None:
        raise _Duplicate


def _touch(conn: DbConnection, profile_id: str, clock: Clock) -> None:
    conn.execute(
        """
        UPDATE students AS s
        SET last_sync_at = CASE WHEN c.clock_mode = 'fixed' THEN c.fixed_at ELSE %s END
        FROM classes AS c
        WHERE c.class_code = s.class_code AND s.profile_id = %s
        """,
        (clock.now(), profile_id),
    )


def _student(conn: DbConnection, profile_id: str) -> Row:
    row = conn.execute(
        "SELECT consent_level FROM students WHERE profile_id = %s", (profile_id,)
    ).fetchone()
    if row is None:
        raise _Rejected("not_in_class")
    return row


def _apply(conn: DbConnection, pack: Pack | None, event: ParsedEvent) -> None:
    envelope, payload = event.envelope, event.payload
    if isinstance(payload, ClassJoined):
        _join(conn, envelope, payload)
        return
    student = _student(conn, envelope.profile_id)
    if isinstance(payload, ProgressSnapshot):
        _snapshot(conn, envelope, payload)
    elif isinstance(payload, ConsentRecorded):
        _consent(conn, pack, envelope, payload)
    elif isinstance(payload, OpportunityResult):
        opportunity = _permitted(student, pack, payload.opportunity_id)
        if any(gap.condition_id not in opportunity.condition_ids for gap in payload.gaps):
            raise _Rejected("invalid_event")
        gaps = [gap.model_dump() for gap in payload.gaps]
        _write_result(conn, envelope, opportunity, payload.status, gaps)
    elif isinstance(payload, OpportunityResultCleared):
        opportunity = _permitted(student, pack, payload.opportunity_id)
        _write_result(conn, envelope, opportunity, None, [])
    elif isinstance(payload, OpportunityApplied):
        opportunity = _permitted(student, pack, payload.opportunity_id)
        _write_applied(conn, envelope, opportunity, payload.applied)


def _permitted(student: Row, pack: Pack | None, opportunity_id: str) -> Opportunity:
    """The §5.4 gate: consent first, so a refused ID is never even looked up."""
    level = student["consent_level"]
    if level == "none":
        raise _Rejected("consent_required")
    opportunity = pack.opportunities.get(opportunity_id) if pack else None
    if opportunity is None:
        raise _Rejected("unknown_opportunity")
    if opportunity.sensitive and level != "full":
        raise _Rejected("full_consent_required")
    return opportunity


def _join(conn: DbConnection, envelope: Envelope, payload: ClassJoined) -> None:
    known = conn.execute(
        "SELECT 1 AS hit FROM classes WHERE class_code = %s", (payload.class_code,)
    ).fetchone()
    if known is None:
        raise _Rejected("unknown_class_code")
    conn.execute(
        """
        INSERT INTO students (
            profile_id, class_code, first_name, joined_at, joined_seq,
            last_active_at, last_sync_at
        )
        VALUES (%(profile)s, %(code)s, %(name)s, %(at)s, %(seq)s, %(at)s, %(at)s)
        ON CONFLICT (profile_id) DO UPDATE SET
            class_code = EXCLUDED.class_code,
            first_name = EXCLUDED.first_name,
            joined_at = EXCLUDED.joined_at,
            joined_seq = EXCLUDED.joined_seq,
            followed_up = students.followed_up AND students.class_code = EXCLUDED.class_code
        WHERE (students.joined_at, students.joined_seq)
            < (EXCLUDED.joined_at, EXCLUDED.joined_seq)
        """,
        {
            "profile": envelope.profile_id,
            "code": payload.class_code,
            "name": payload.first_name,
            "at": envelope.occurred_at,
            "seq": envelope.seq,
        },
    )


def _snapshot(conn: DbConnection, envelope: Envelope, payload: ProgressSnapshot) -> None:
    conn.execute(
        """
        UPDATE students SET
            journey_stage = %(stage)s,
            eligible_count = %(eligible)s,
            near_count = %(near)s,
            need_info_count = %(need_info)s,
            not_eligible_count = %(not_eligible)s,
            applied_total = %(applied)s,
            near_gap_stuck = %(stuck)s,
            last_active_at = %(active)s,
            snapshot_at = %(at)s,
            snapshot_seq = %(seq)s
        WHERE profile_id = %(profile)s
          AND (snapshot_at IS NULL OR (snapshot_at, snapshot_seq) < (%(at)s, %(seq)s))
        """,
        {
            "stage": payload.journey_stage,
            "eligible": payload.counts.eligible,
            "near": payload.counts.near,
            "need_info": payload.counts.need_info,
            "not_eligible": payload.counts.not_eligible,
            "applied": payload.applied_total,
            "stuck": payload.near_gap_stuck,
            "active": payload.last_active_at,
            "at": envelope.occurred_at,
            "seq": envelope.seq,
            "profile": envelope.profile_id,
        },
    )


def _consent(
    conn: DbConnection, pack: Pack | None, envelope: Envelope, payload: ConsentRecorded
) -> None:
    changed = conn.execute(
        """
        UPDATE students
        SET consent_level = %(level)s, consent_at = %(at)s, consent_seq = %(seq)s
        WHERE profile_id = %(profile)s
          AND (consent_at IS NULL OR (consent_at, consent_seq) < (%(at)s, %(seq)s))
        RETURNING profile_id
        """,
        {
            "level": payload.level,
            "at": envelope.occurred_at,
            "seq": envelope.seq,
            "profile": envelope.profile_id,
        },
    ).fetchone()
    if changed is None:
        return
    if payload.level == "none":
        conn.execute(
            "DELETE FROM student_opportunities WHERE profile_id = %s", (envelope.profile_id,)
        )
    elif payload.level == "basic":
        flagged = pack.flagged_ids if pack else []
        conn.execute(
            """
            DELETE FROM student_opportunities
            WHERE profile_id = %s AND (sensitive OR opportunity_id = ANY(%s))
            """,
            (envelope.profile_id, flagged),
        )


def _write_result(
    conn: DbConnection,
    envelope: Envelope,
    opportunity: Opportunity,
    status: str | None,
    gaps: list[dict[str, str]],
) -> None:
    conn.execute(
        """
        INSERT INTO student_opportunities AS o (
            profile_id, opportunity_id, sensitive, status, gaps, result_at, result_seq
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s)
        ON CONFLICT (profile_id, opportunity_id) DO UPDATE SET
            sensitive = EXCLUDED.sensitive,
            status = EXCLUDED.status,
            gaps = EXCLUDED.gaps,
            result_at = EXCLUDED.result_at,
            result_seq = EXCLUDED.result_seq
        WHERE o.result_at IS NULL
           OR (o.result_at, o.result_seq) < (EXCLUDED.result_at, EXCLUDED.result_seq)
        """,
        (
            envelope.profile_id,
            opportunity.opportunity_id,
            opportunity.sensitive,
            status,
            Jsonb(gaps),
            envelope.occurred_at,
            envelope.seq,
        ),
    )


def _write_applied(
    conn: DbConnection, envelope: Envelope, opportunity: Opportunity, applied: bool
) -> None:
    conn.execute(
        """
        INSERT INTO student_opportunities AS o (
            profile_id, opportunity_id, sensitive, applied, applied_at, applied_seq
        )
        VALUES (%s, %s, %s, %s, %s, %s)
        ON CONFLICT (profile_id, opportunity_id) DO UPDATE SET
            sensitive = EXCLUDED.sensitive,
            applied = EXCLUDED.applied,
            applied_at = EXCLUDED.applied_at,
            applied_seq = EXCLUDED.applied_seq
        WHERE o.applied_at IS NULL
           OR (o.applied_at, o.applied_seq) < (EXCLUDED.applied_at, EXCLUDED.applied_seq)
        """,
        (
            envelope.profile_id,
            opportunity.opportunity_id,
            opportunity.sensitive,
            applied,
            envelope.occurred_at,
            envelope.seq,
        ),
    )
