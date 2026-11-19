"""The fictional demo class on its fixed clock (DEM-1, CONTRACTS §6.7, ADR-0014)."""

from __future__ import annotations

from datetime import datetime, timedelta

from server.app.accounts import upsert_account
from server.app.clock import IST
from server.app.config import Settings
from server.app.db import DbConnection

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
