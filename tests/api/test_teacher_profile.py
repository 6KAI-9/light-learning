"""Teacher profile and the student-facing teacher card (PROF-2, row 51, CONTRACTS §6.11)."""

from __future__ import annotations

from api_support import ADMIN_PASSWORD, DEMO_CLASS, DEMO_PASSWORD, TEACHER_CLASS, TEACHER_USERNAME
from teacher_support import PROFILE_KEYS, SIGNUP, bearer, error_code, sign_up

from server.app.accounts import create_class

OTHER_EMAIL = "other.fixture@example.test"
CARD_KEYS = {"name", "designation", "institution", "verification"}


def make_class(api, code="246810", name="FIXTURE Meena's class", owner=SIGNUP["email"]):
    with api.app.state.db.connection() as conn:
        create_class(conn, code, name, owner)


def get_profile(api, headers):
    return api.get("/v1/teacher/profile", headers=headers)


def patch_profile(api, headers, **fields):
    return api.patch("/v1/teacher/profile", headers=headers, json=fields)


def test_row_51_profile_needs_a_teacher_token(api):
    assert api.get("/v1/teacher/profile").status_code == 401
    assert api.patch("/v1/teacher/profile", json={"name": "x"}).status_code == 401
    admin = bearer(api, "admin", ADMIN_PASSWORD)
    assert get_profile(api, admin).status_code == 403


def test_row_51_profile_shows_every_field_and_the_classes_with_codes(api):
    sign_up(api)
    make_class(api, "246810", "FIXTURE B")
    make_class(api, "135790", "FIXTURE A")

    response = get_profile(api, bearer(api))

    assert response.status_code == 200
    body = response.json()
    assert set(body) == PROFILE_KEYS
    assert body["name"] == SIGNUP["name"]
    assert body["designation"] == SIGNUP["designation"]
    assert body["institution"] == SIGNUP["institution"]
    assert body["institution_type"] == "school"
    assert body["district"] == SIGNUP["district"]
    assert body["email"] == SIGNUP["email"]
    assert body["verification"] == {"kind": "none", "detail": None}
    assert body["office_hours"] is None
    assert body["classes"] == [
        {"class_code": "135790", "name": "FIXTURE A"},
        {"class_code": "246810", "name": "FIXTURE B"},
    ]


def test_row_51_a_teacher_profile_lists_only_their_own_classes(api):
    sign_up(api)
    sign_up(api, email=OTHER_EMAIL)
    make_class(api)

    assert get_profile(api, bearer(api, OTHER_EMAIL)).json()["classes"] == []


def test_row_51_the_seeded_demo_teacher_has_seed_verification_and_the_demo_class(api):
    headers = bearer(api, "demo_teacher", DEMO_PASSWORD)

    body = get_profile(api, headers).json()

    assert body["verification"]["kind"] == "seed"
    assert [c["class_code"] for c in body["classes"]] == [DEMO_CLASS]
    assert "Demo" in body["name"]


def test_row_51_a_teacher_without_a_profile_row_gets_404_not_a_crash(api):
    headers = bearer(api, TEACHER_USERNAME, "fixture-teacher-password")

    response = get_profile(api, headers)

    assert response.status_code == 404
    assert error_code(response) == "not_found"


def test_row_51_patch_changes_only_the_fields_sent_and_returns_the_profile(api):
    sign_up(api)
    headers = bearer(api)

    response = patch_profile(
        api,
        headers,
        name="FIXTURE Meena R. Rao",
        designation="principal",
        institution_type="junior_college",
        office_hours="FIXTURE Mon-Fri, 4 to 5 pm",
    )

    assert response.status_code == 200
    body = response.json()
    assert body["name"] == "FIXTURE Meena R. Rao"
    assert body["designation"] == "principal"
    assert body["institution_type"] == "junior_college"
    assert body["office_hours"] == "FIXTURE Mon-Fri, 4 to 5 pm"
    assert body["institution"] == SIGNUP["institution"]
    assert body["district"] == SIGNUP["district"]
    assert get_profile(api, headers).json() == body


def test_row_51_patch_can_clear_office_hours_and_an_empty_patch_changes_nothing(api):
    sign_up(api)
    headers = bearer(api)
    patch_profile(api, headers, office_hours="FIXTURE hours")

    assert patch_profile(api, headers).json()["office_hours"] == "FIXTURE hours"
    assert patch_profile(api, headers, office_hours=None).json()["office_hours"] is None


def test_row_51_patch_cannot_change_email_password_or_verification(api):
    sign_up(api)
    headers = bearer(api)

    for field, value in (
        ("email", "new.fixture@example.test"),
        ("password", "another-strong-password-9"),
        ("verification", {"kind": "email", "detail": "x"}),
        ("classes", []),
        ("role", "admin"),
    ):
        response = patch_profile(api, headers, **{field: value})

        assert response.status_code == 422, field
        assert error_code(response) == "invalid_request"
    assert get_profile(api, headers).json()["verification"]["kind"] == "none"


def test_row_51_patch_refuses_bad_values_and_echoes_nothing(api):
    sign_up(api)
    headers = bearer(api)

    cases = [
        {"name": None},
        {"name": ""},
        {"designation": "wizard-designation"},
        {"institution_type": "castle-institution"},
        {"district": "atlantis-district"},
        {"institution": None},
        {"office_hours": "h" * 121},
    ]
    for fields in cases:
        response = patch_profile(api, headers, **fields)

        assert response.status_code == 422, fields
        assert error_code(response) == "invalid_request"
        for value in fields.values():
            assert not value or value not in response.text
    assert get_profile(api, headers).json()["name"] == SIGNUP["name"]


def test_row_51_the_student_card_shows_only_name_designation_institution_and_badge(api):
    sign_up(api)
    headers = bearer(api)
    patch_profile(api, headers, office_hours="FIXTURE private-ish hours")
    make_class(api)
    make_class(api, "135790", "FIXTURE Second class")

    response = api.get("/v1/classes/246810/teacher")

    assert response.status_code == 200
    assert response.json() == {
        "name": SIGNUP["name"],
        "designation": "teacher",
        "institution": SIGNUP["institution"],
        "verification": {"kind": "none", "detail": None},
    }
    assert set(response.json()) == CARD_KEYS
    for hidden in (SIGNUP["email"], SIGNUP["district"], "private-ish", "135790", "Second class"):
        assert hidden not in response.text


def test_row_51_the_student_card_needs_no_token_and_follows_profile_edits(api):
    sign_up(api)
    make_class(api)
    patch_profile(api, bearer(api), name="FIXTURE Renamed", institution="FIXTURE New School")

    body = api.get("/v1/classes/246810/teacher").json()

    assert body["name"] == "FIXTURE Renamed"
    assert body["institution"] == "FIXTURE New School"


def test_row_51_the_demo_class_card_shows_the_seed_badge(api):
    body = api.get(f"/v1/classes/{DEMO_CLASS}/teacher").json()

    assert set(body) == CARD_KEYS
    assert body["verification"]["kind"] == "seed"


def test_row_51_an_unknown_class_or_one_without_a_teacher_profile_is_404(api):
    for code in ("999999", TEACHER_CLASS, "abc", "12345"):
        response = api.get(f"/v1/classes/{code}/teacher")

        assert response.status_code == 404, code
        assert error_code(response) == "not_found"
        assert code not in response.text
