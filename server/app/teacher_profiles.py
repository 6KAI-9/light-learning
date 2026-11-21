"""Teacher profile storage (CONTRACTS §6.11, AUTH-3, PROF-2)."""

from __future__ import annotations

from typing import Any, Literal

from server.app.db import DbConnection

Designation = Literal["teacher", "lecturer", "principal", "training_officer", "coordinator"]
InstitutionType = Literal["school", "junior_college", "iti", "polytechnic", "degree_college", "ngo"]

DEMO_PROFILE = {
    "name": "Demo Teacher",
    "designation": "teacher",
    "institution": "Demo Junior College (fictional)",
    "institution_type": "junior_college",
    "district": "guntur",
    "verification_kind": "seed",
    "verification_detail": "Seeded demo account",
}

_EDITABLE = ("name", "designation", "institution", "institution_type", "district", "office_hours")


def _verification(row: dict[str, Any]) -> dict[str, Any]:
    return {"kind": row["verification_kind"], "detail": row["verification_detail"]}


def seed_demo_profile(conn: DbConnection, username: str) -> None:
    """The seeded demo teacher's profile, written once so later edits stay."""
    conn.execute(
        """
        INSERT INTO teacher_profiles (
            username, name, designation, institution, institution_type, district,
            verification_kind, verification_detail
        )
        VALUES (%(username)s, %(name)s, %(designation)s, %(institution)s, %(institution_type)s,
                %(district)s, %(verification_kind)s, %(verification_detail)s)
        ON CONFLICT (username) DO NOTHING
        """,
        {"username": username, **DEMO_PROFILE},
    )


def insert_profile(conn: DbConnection, username: str, fields: dict[str, Any]) -> None:
    conn.execute(
        """
        INSERT INTO teacher_profiles (username, name, designation, institution, institution_type,
                                      district)
        VALUES (%(username)s, %(name)s, %(designation)s, %(institution)s, %(institution_type)s,
                %(district)s)
        """,
        {"username": username, **fields},
    )


def update_profile(conn: DbConnection, username: str, fields: dict[str, Any]) -> None:
    changes = {key: value for key, value in fields.items() if key in _EDITABLE}
    if not changes:
        return
    # Column names come from the fixed _EDITABLE list, never from the client.
    assignments = ", ".join(f"{column} = %({column})s" for column in changes)
    conn.execute(
        f"UPDATE teacher_profiles SET {assignments} WHERE username = %(username)s",  # noqa: S608
        {**changes, "username": username},
    )


def read_profile(conn: DbConnection, username: str) -> dict[str, Any] | None:
    """The §6.11 profile, or None for an account that has no profile (admin, test seeds)."""
    row = conn.execute("SELECT * FROM teacher_profiles WHERE username = %s", (username,)).fetchone()
    if row is None:
        return None
    classes = conn.execute(
        "SELECT class_code, name FROM classes WHERE owner = %s ORDER BY class_code", (username,)
    ).fetchall()
    return {
        "name": row["name"],
        "designation": row["designation"],
        "institution": row["institution"],
        "institution_type": row["institution_type"],
        "district": row["district"],
        "email": username,
        "verification": _verification(row),
        "office_hours": row["office_hours"],
        "classes": [{"class_code": c["class_code"], "name": c["name"]} for c in classes],
    }


def read_card(conn: DbConnection, class_code: str) -> dict[str, Any] | None:
    """What a student may see of the class's teacher, and nothing else."""
    row = conn.execute(
        """
        SELECT p.name, p.designation, p.institution, p.verification_kind, p.verification_detail
        FROM classes c JOIN teacher_profiles p ON p.username = c.owner
        WHERE c.class_code = %s
        """,
        (class_code,),
    ).fetchone()
    if row is None:
        return None
    return {
        "name": row["name"],
        "designation": row["designation"],
        "institution": row["institution"],
        "verification": _verification(row),
    }
