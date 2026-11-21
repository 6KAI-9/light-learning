"""The fictional demo class on its fixed clock (DEM-1, CONTRACTS §6.7, ADR-0014)."""

from __future__ import annotations

from datetime import datetime, timedelta

from server.app.accounts import upsert_account
from server.app.clock import IST, to_instant
from server.app.config import Settings
from server.app.db import DbConnection
from server.app.teacher_profiles import seed_demo_profile

DEMO_CLASS_CODE = "000000"
DEMO_CLASS_NAME = "Demo class"
DEMO_TEACHER = "demo_teacher"
ADMIN_USERNAME = "admin"
DEMO_CLOCK = datetime(2026, 11, 23, 11, 0, tzinfo=IST)

SEED_PROFILE_ID = "6f1d2c3e-8a4b-4c5d-9e6f-0a1b2c3d4e5f"
SEED_FIRST_NAME = "Kiran"
SEED_LAST_ACTIVE = DEMO_CLOCK - timedelta(days=8)


def insert_seed_student(conn: DbConnection) -> None:
    conn.execute(
        """
        INSERT INTO students (
            profile_id, class_code, first_name, joined_at, joined_seq,
            last_active_at, last_sync_at
        )
        VALUES (%(profile)s, %(code)s, %(name)s, %(at)s, 0, %(at)s, %(at)s)
        """,
        {
            "profile": SEED_PROFILE_ID,
            "code": DEMO_CLASS_CODE,
            "name": SEED_FIRST_NAME,
            "at": SEED_LAST_ACTIVE,
        },
    )


def prepare_database(conn: DbConnection, settings: Settings) -> None:
    """Accounts from the environment, and the demo class the first time only."""
    with conn.transaction():
        upsert_account(conn, DEMO_TEACHER, settings.demo_teacher_password, "demo_teacher")
        upsert_account(conn, ADMIN_USERNAME, settings.admin_password, "admin")
        seed_demo_profile(conn, DEMO_TEACHER)
        created = conn.execute(
            """
            INSERT INTO classes (class_code, name, owner, clock_mode, fixed_at)
            VALUES (%s, %s, %s, 'fixed', %s)
            ON CONFLICT (class_code) DO NOTHING
            RETURNING class_code
            """,
            (DEMO_CLASS_CODE, DEMO_CLASS_NAME, DEMO_TEACHER, DEMO_CLOCK),
        ).fetchone()
        if created:
            insert_seed_student(conn)


def demo_status(conn: DbConnection) -> dict[str, object]:
    """The demo class as preflight needs it. No names (CONTRACTS §6.7)."""
    students = conn.execute(
        "SELECT * FROM students WHERE class_code = %s", (DEMO_CLASS_CODE,)
    ).fetchall()
    events = conn.execute(
        "SELECT count(*) AS n FROM sync_events WHERE profile_id IN"
        " (SELECT profile_id FROM students WHERE class_code = %s)",
        (DEMO_CLASS_CODE,),
    ).fetchone()["n"]
    results = conn.execute(
        "SELECT count(*) AS n FROM student_opportunities WHERE profile_id IN"
        " (SELECT profile_id FROM students WHERE class_code = %s)",
        (DEMO_CLASS_CODE,),
    ).fetchone()["n"]
    seed = next((s for s in students if str(s["profile_id"]) == SEED_PROFILE_ID), None)
    seed_untouched = seed is not None and (
        seed["first_name"] == SEED_FIRST_NAME
        and seed["journey_stage"] == "discover"
        and (seed["eligible_count"], seed["near_count"], seed["need_info_count"]) == (0, 0, 0)
        and seed["not_eligible_count"] == 0
        and seed["applied_total"] == 0
        and not seed["near_gap_stuck"]
        and seed["last_active_at"] == SEED_LAST_ACTIVE
        and seed["consent_level"] == "none"
        and not seed["followed_up"]
    )
    return {
        "class_code": DEMO_CLASS_CODE,
        "clock": to_instant(DEMO_CLOCK),
        "is_clean": seed_untouched and len(students) == 1 and events == 0 and results == 0,
        "seeded_stuck_present": seed is not None
        and DEMO_CLOCK - seed["last_active_at"] >= timedelta(days=7),
        "student_count": len(students),
    }


def reset_demo_class(conn: DbConnection) -> None:
    """Delete everything in the demo class, event records included, and restore the seed."""
    with conn.transaction():
        conn.execute(
            "DELETE FROM sync_events WHERE profile_id IN"
            " (SELECT profile_id FROM students WHERE class_code = %s)",
            (DEMO_CLASS_CODE,),
        )
        conn.execute("DELETE FROM students WHERE class_code = %s", (DEMO_CLASS_CODE,))
        insert_seed_student(conn)
