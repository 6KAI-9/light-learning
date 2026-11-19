"""The teacher's class view (CONTRACTS §6.6, §5.6). Nothing sensitive is ever stored to show."""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any
from uuid import UUID

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict

from server.app.clock import to_instant
from server.app.db import DbConnection
from server.app.deps import ClockDep, DbDep, rate_limited
from server.app.errors import ApiError
from server.app.tokens import TeacherDep

router = APIRouter(prefix="/v1/teacher", tags=["teacher"])
INACTIVE_AFTER = timedelta(days=7)


class ClassSummary(BaseModel):
    class_code: str
    name: str
    student_count: int


class ClassList(BaseModel):
    classes: list[ClassSummary]


class StudentPatch(BaseModel):
    model_config = ConfigDict(extra="forbid")

    followed_up: bool


def _own_class(conn: DbConnection, class_code: str, owner: str) -> dict[str, Any]:
    row = conn.execute(
        "SELECT class_code, name, clock_mode, fixed_at FROM classes"
        " WHERE class_code = %s AND owner = %s",
        (class_code, owner),
    ).fetchone()
    if row is None:
        raise ApiError(404, "not_found", "No such class.")
    return row


def _class_now(row: dict[str, Any], clock_now: datetime) -> datetime:
    return row["fixed_at"] if row["clock_mode"] == "fixed" else clock_now


def _student(row: dict[str, Any], now: datetime, matches: list[dict[str, Any]] | None) -> dict:
    reasons = []
    if now - row["last_active_at"] >= INACTIVE_AFTER:
        reasons.append("inactive")
    if row["near_gap_stuck"]:
        reasons.append("near_gap")
    student: dict[str, Any] = {
        "profile_id": str(row["profile_id"]),
        "first_name": row["first_name"],
        "journey_stage": row["journey_stage"],
        "counts": {
            "eligible": row["eligible_count"],
            "near": row["near_count"],
            "need_info": row["need_info_count"],
            "not_eligible": row["not_eligible_count"],
        },
        "applied_total": row["applied_total"],
        "stuck": bool(reasons),
        "stuck_reasons": reasons,
        "last_active_at": to_instant(row["last_active_at"]),
        "last_sync_at": to_instant(row["last_sync_at"]),
        "consent_level": row["consent_level"],
        "followed_up": row["followed_up"],
    }
    if matches is not None:
        student["matches"] = matches
    return student


def _matches(conn: DbConnection, class_code: str) -> dict[UUID, list[dict[str, Any]]]:
    rows = conn.execute(
        """
        SELECT o.profile_id, o.opportunity_id, o.status, o.gaps, o.applied, o.sensitive
        FROM student_opportunities o JOIN students s USING (profile_id)
        WHERE s.class_code = %s AND (o.status IS NOT NULL OR o.applied)
        ORDER BY o.opportunity_id
        """,
        (class_code,),
    ).fetchall()
    grouped: dict[UUID, list[dict[str, Any]]] = {}
    for row in rows:
        grouped.setdefault(row["profile_id"], []).append(
            {
                "opportunity_id": row["opportunity_id"],
                "status": row["status"],
                "gaps": row["gaps"],
                "applied": row["applied"],
                "sensitive": row["sensitive"],
            }
        )
    return grouped


@router.get("/classes", summary="The teacher's classes", dependencies=[rate_limited("teacher")])
def classes(db: DbDep, who: TeacherDep) -> ClassList:
    with db.connection() as conn:
        rows = conn.execute(
            """
            SELECT c.class_code, c.name, count(s.profile_id)::int AS student_count
            FROM classes c LEFT JOIN students s USING (class_code)
            WHERE c.owner = %s GROUP BY c.class_code, c.name ORDER BY c.class_code
            """,
            (who.username,),
        ).fetchall()
    return ClassList(classes=[ClassSummary(**row) for row in rows])


@router.get(
    "/classes/{class_code}",
    summary="Class view",
    dependencies=[rate_limited("teacher")],
)
def class_view(class_code: str, db: DbDep, clock: ClockDep, who: TeacherDep) -> dict[str, Any]:
    """Stuck students first. `matches` appears only for students who gave consent; at basic
    consent flagged opportunities are never included."""
    with db.connection() as conn:
        klass = _own_class(conn, class_code, who.username)
        now = _class_now(klass, clock.now())
        students = conn.execute(
            "SELECT * FROM students WHERE class_code = %s", (class_code,)
        ).fetchall()
        grouped = _matches(conn, class_code)
    shown = []
    for row in students:
        level = row["consent_level"]
        matches = None
        if level != "none":
            found = grouped.get(row["profile_id"], [])
            matches = [m for m in found if level == "full" or not m["sensitive"]]
        shown.append(_student(row, now, matches))
    shown.sort(key=lambda s: (not s["stuck"], s["first_name"], s["profile_id"]))
    return {
        "class_code": klass["class_code"],
        "name": klass["name"],
        "generated_at": to_instant(now),
        "students": shown,
    }


@router.patch(
    "/classes/{class_code}/students/{profile_id}",
    summary="Record that the teacher followed up",
    dependencies=[rate_limited("teacher")],
)
def follow_up(
    class_code: str,
    profile_id: UUID,
    body: StudentPatch,
    db: DbDep,
    clock: ClockDep,
    who: TeacherDep,
) -> dict[str, Any]:
    with db.connection() as conn:
        klass = _own_class(conn, class_code, who.username)
        row = conn.execute(
            "UPDATE students SET followed_up = %s WHERE profile_id = %s AND class_code = %s"
            " RETURNING *",
            (body.followed_up, str(profile_id), class_code),
        ).fetchone()
    if row is None:
        raise ApiError(404, "not_found", "No such student.")
    return _student(row, _class_now(klass, clock.now()), None)
