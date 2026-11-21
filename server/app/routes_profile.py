"""Teacher sign-up, own profile, and the student-facing teacher card (CONTRACTS §6.11)."""

from __future__ import annotations

from typing import Annotated, Any, Literal

import psycopg.errors
from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

from server.app.accounts import hash_password
from server.app.deps import DbDep, PackDep, rate_limited
from server.app.errors import ApiError
from server.app.packs import Pack
from server.app.password_policy import MAX_PASSWORD_LENGTH, check_new_password
from server.app.teacher_profiles import (
    Designation,
    InstitutionType,
    insert_profile,
    read_card,
    read_profile,
    update_profile,
)
from server.app.tokens import TeacherDep

router = APIRouter(tags=["teacher profile"])

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
Institution = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
District = Annotated[str, StringConstraints(pattern=r"^[a-z][a-z0-9_]{0,39}$")]
Email = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, to_lower=True, max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$"
    ),
]
OfficeHours = Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)]


class SignUp(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Name
    designation: Designation
    institution: Institution
    institution_type: InstitutionType
    district: District
    email: Email
    password: Annotated[str, Field(max_length=MAX_PASSWORD_LENGTH)]


class ProfilePatch(BaseModel):
    """Any of these; email, password and verification never change here."""

    model_config = ConfigDict(extra="forbid")

    name: Name | None = None
    designation: Designation | None = None
    institution: Institution | None = None
    institution_type: InstitutionType | None = None
    district: District | None = None
    office_hours: OfficeHours | None = None

    @field_validator("name", "designation", "institution", "institution_type", "district")
    @classmethod
    def _not_null(cls, value: Any) -> Any:
        if value is None:
            raise ValueError("null")
        return value


class Verification(BaseModel):
    kind: Literal["none", "seed", "email", "invite"]
    detail: str | None


class ClassRef(BaseModel):
    class_code: str
    name: str


class TeacherProfile(BaseModel):
    name: str
    designation: Designation
    institution: str
    institution_type: InstitutionType
    district: str
    email: str
    verification: Verification
    office_hours: str | None
    classes: list[ClassRef]


class TeacherCard(BaseModel):
    """All a student sees of their teacher. Nothing else is ever added here."""

    name: str
    designation: Designation
    institution: str
    verification: Verification


def _check_district(pack: Pack | None, district: str) -> None:
    known = pack.districts if pack else frozenset()
    if known and district not in known:
        raise ApiError(
            422,
            "invalid_request",
            "The request is not valid.",
            details=[{"field": "district", "issue": "unknown_district"}],
        )


@router.post(
    "/v1/teachers",
    summary="Teacher sign-up",
    status_code=201,
    response_model=TeacherProfile,
    dependencies=[rate_limited("signup")],
    responses={
        409: {"description": "`email_taken`: this email is already registered."},
        422: {
            "description": "`invalid_request`, or `weak_password` "
            "(under 10 characters, or on the common-password list)."
        },
    },
)
def sign_up(body: SignUp, db: DbDep, pack: PackDep) -> dict[str, Any]:
    """Create a teacher account. The email, compared without regard to letter case, is the
    username. The password is stored only as an Argon2id hash. No token is returned: the client
    then calls `POST /v1/auth/token`, the OAuth2 password flow, which is a proof-of-concept
    shortcut (RFC 9700 says that grant MUST NOT be used; production moves to authorization code
    with PKCE)."""
    _check_district(pack, body.district)
    check_new_password(body.password)
    password_hash = hash_password(body.password)
    fields = body.model_dump(exclude={"email", "password"})
    try:
        with db.connection() as conn, conn.transaction():
            conn.execute(
                "INSERT INTO accounts (username, password_hash, role) VALUES (%s, %s, 'teacher')",
                (body.email, password_hash),
            )
            insert_profile(conn, body.email, fields)
            profile = read_profile(conn, body.email)
    except psycopg.errors.UniqueViolation as exc:
        raise ApiError(409, "email_taken", "This email is already registered.") from exc
    assert profile is not None
    return profile


@router.get(
    "/v1/teacher/profile",
    summary="Own teacher profile",
    response_model=TeacherProfile,
    dependencies=[rate_limited("teacher")],
)
def get_profile(db: DbDep, who: TeacherDep) -> dict[str, Any]:
    with db.connection() as conn:
        profile = read_profile(conn, who.username)
    if profile is None:
        raise ApiError(404, "not_found", "This account has no teacher profile.")
    return profile


@router.patch(
    "/v1/teacher/profile",
    summary="Edit own teacher profile",
    response_model=TeacherProfile,
    dependencies=[rate_limited("teacher")],
)
def patch_profile(body: ProfilePatch, db: DbDep, pack: PackDep, who: TeacherDep) -> dict[str, Any]:
    """Change any of name, designation, institution, institution_type, district, office_hours.
    `office_hours` may be null or empty to clear it."""
    fields = body.model_dump(exclude_unset=True)
    if fields.get("district") is not None:
        _check_district(pack, fields["district"])
    if "office_hours" in fields:
        fields["office_hours"] = fields["office_hours"] or None
    with db.connection() as conn, conn.transaction():
        if read_profile(conn, who.username) is None:
            raise ApiError(404, "not_found", "This account has no teacher profile.")
        update_profile(conn, who.username, fields)
        profile = read_profile(conn, who.username)
    assert profile is not None
    return profile


@router.get(
    "/v1/classes/{class_code}/teacher",
    summary="The teacher card a student sees",
    response_model=TeacherCard,
    dependencies=[rate_limited("teacher_card")],
)
def teacher_card(class_code: str, db: DbDep) -> dict[str, Any]:
    """No sign-in. Only name, designation, institution and verification (PROF-2)."""
    with db.connection() as conn:
        card = read_card(conn, class_code)
    if card is None:
        raise ApiError(404, "not_found", "No teacher is shown for this class.")
    return card
