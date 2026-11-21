"""Teacher sign-in and the class view (TCH-1, TCH-2, SYN-3, CONTRACTS §6.5, §6.6)."""

from __future__ import annotations

import json
from dataclasses import replace
from datetime import timedelta

from api_support import (
    ADMIN_PASSWORD,
    DEMO_CLASS,
    DEMO_PASSWORD,
    FLAGGED_OPPORTUNITY,
    OTHER_CLASS,
    PLAIN_OPPORTUNITY,
    TEACHER_CLASS,
    TEACHER_PASSWORD,
    TEACHER_USERNAME,
    Phone,
    gap,
    send,
)

from server.app.accounts import create_class, create_teacher

FORBIDDEN_WORDS = ("caste", "income", "disability", "religion", "minority", "documents")


def sign_in(client, username=TEACHER_USERNAME, password=TEACHER_PASSWORD):
    return client.post(
        "/v1/auth/token",
        data={"grant_type": "password", "username": username, "password": password},
    )


def auth(client, **kwargs) -> dict[str, str]:
    body = sign_in(client, **kwargs).json()
    return {"Authorization": f"Bearer {body['access_token']}"}


def view(client, code=TEACHER_CLASS, headers=None):
    return client.get(f"/v1/teacher/classes/{code}", headers=headers or auth(client))


def test_row_17_teacher_signs_in_and_gets_a_bearer_token(api):
    response = sign_in(api)

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["expires_in"] == 43200
    assert body["role"] == "teacher"
    assert body["access_token"]


def test_row_17_demo_teacher_and_admin_get_their_roles(api):
    assert sign_in(api, "demo_teacher", DEMO_PASSWORD).json()["role"] == "demo_teacher"
    assert sign_in(api, "admin", ADMIN_PASSWORD).json()["role"] == "admin"


def test_row_17_wrong_password_and_unknown_user_look_the_same(api):
    wrong = sign_in(api, password="not-the-password")
    unknown = sign_in(api, username="nobody", password="not-the-password")

    assert wrong.status_code == unknown.status_code == 400
    assert wrong.json() == unknown.json()
    assert wrong.json()["error"] == "invalid_grant"
    assert "not-the-password" not in wrong.text


def test_row_17_other_grant_types_are_refused(api):
    response = api.post(
        "/v1/auth/token",
        data={"grant_type": "client_credentials", "username": "x", "password": "y"},
    )

    assert response.status_code == 400
    assert response.json()["error"] == "unsupported_grant_type"


def test_row_17_sign_in_without_a_signing_key_is_503(client_for, full_settings, clock):
    client = client_for(replace(full_settings, token_signing_key=None), clock)
    with client.app.state.db.connection() as conn:
        create_teacher(conn, TEACHER_USERNAME, TEACHER_PASSWORD)

    response = sign_in(client)

    assert response.status_code == 503
    assert response.json()["error"]["code"] == "service_unavailable"


def test_row_17_class_view_needs_a_token(api):
    response = api.get(f"/v1/teacher/classes/{TEACHER_CLASS}")

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "not_authenticated"


def test_row_17_garbage_token_is_refused(api):
    response = view(api, headers={"Authorization": "Bearer not.a.token"})

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "not_authenticated"


def test_row_17_token_expires_on_the_injected_clock(api, clock):
    headers = auth(api)
    clock.advance(timedelta(hours=11, minutes=59))
    assert view(api, headers=headers).status_code == 200

    clock.advance(timedelta(minutes=2))
    response = view(api, headers=headers)

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "token_expired"


def test_row_17_admin_cannot_read_a_class(api):
    response = view(api, headers=auth(api, username="admin", password=ADMIN_PASSWORD))

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "forbidden"


def test_row_17_teacher_lists_only_their_own_classes(api):
    with api.app.state.db.connection() as conn:
        create_teacher(conn, "other_teacher", "other-password-fixture")
        create_class(conn, OTHER_CLASS, "FIXTURE Other", "other_teacher")
    phone = Phone()
    send(api, phone, phone.join())

    body = api.get("/v1/teacher/classes", headers=auth(api)).json()

    assert body == {
        "classes": [{"class_code": TEACHER_CLASS, "name": "FIXTURE Class", "student_count": 1}]
    }


def test_row_17_a_class_the_teacher_does_not_own_is_404(api):
    with api.app.state.db.connection() as conn:
        create_teacher(conn, "other_teacher", "other-password-fixture")
        create_class(conn, OTHER_CLASS, "FIXTURE Other", "other_teacher")

    for code in (OTHER_CLASS, DEMO_CLASS, "999999"):
        response = view(api, code)
        assert response.status_code == 404
        assert response.json()["error"]["code"] == "not_found"


def test_row_17_joined_student_appears_with_zeros_and_no_matches_key(api):
    phone = Phone("Asha")
    send(api, phone, phone.join())

    body = view(api).json()

    assert [s["first_name"] for s in body["students"]] == ["Asha"]
    student = body["students"][0]
    assert student["profile_id"] == phone.profile_id
    assert student["journey_stage"] == "discover"
    assert student["counts"] == {"eligible": 0, "near": 0, "need_info": 0, "not_eligible": 0}
    assert student["applied_total"] == 0
    assert student["stuck"] is False
    assert student["stuck_reasons"] == []
    assert student["consent_level"] == "none"
    assert student["followed_up"] is False
    assert "matches" not in student


def test_row_17_class_view_holds_no_sensitive_fields(api):
    phone = Phone("Asha")
    send(api, phone, phone.join(), phone.consent("full"), phone.result(FLAGGED_OPPORTUNITY))

    text = json.dumps(view(api).json()).lower()

    for word in FORBIDDEN_WORDS:
        assert word not in text


def test_row_17_student_silent_for_seven_days_is_stuck_inactive(api, clock):
    quiet = Phone("Zoya")
    send(api, quiet, quiet.join())
    clock.advance(timedelta(days=7) - timedelta(minutes=1))
    active = Phone("Asha", at=clock.now())
    send(api, active, active.join())
    assert [s["stuck"] for s in view(api).json()["students"]] == [False, False]

    clock.advance(timedelta(minutes=1))
    students = view(api).json()["students"]

    assert [s["first_name"] for s in students] == ["Zoya", "Asha"]  # stuck first
    assert students[0]["stuck_reasons"] == ["inactive"]
    assert students[1]["stuck"] is False


def test_row_17_phone_reported_near_gap_stuck_is_shown(api):
    phone = Phone("Asha")
    send(api, phone, phone.join(), phone.snapshot(near_gap_stuck=True))

    student = view(api).json()["students"][0]

    assert student["stuck"] is True
    assert student["stuck_reasons"] == ["near_gap"]


def test_row_17_students_sort_by_name_then_profile_id(api):
    phones = [Phone("Bina"), Phone("Asha"), Phone("Asha")]
    for phone in phones:
        send(api, phone, phone.join())

    students = view(api).json()["students"]

    keys = [(s["first_name"], s["profile_id"]) for s in students]
    assert keys == sorted(keys)
    assert [s["first_name"] for s in students] == ["Asha", "Asha", "Bina"]


def test_row_33_matches_follow_consent_and_flagged_stay_out_at_basic(api):
    phone = Phone("Asha")
    send(
        api,
        phone,
        phone.join(),
        phone.consent("full"),
        phone.result(PLAIN_OPPORTUNITY, "near", [gap()]),
        phone.result(FLAGGED_OPPORTUNITY, "eligible"),
        phone.applied(PLAIN_OPPORTUNITY),
    )

    full = view(api).json()["students"][0]
    assert [m["opportunity_id"] for m in full["matches"]] == [
        PLAIN_OPPORTUNITY,
        FLAGGED_OPPORTUNITY,
    ]
    plain = next(m for m in full["matches"] if m["opportunity_id"] == PLAIN_OPPORTUNITY)
    assert plain["status"] == "near"
    assert plain["applied"] is True
    assert plain["gaps"] == [gap()]

    send(api, phone, phone.consent("basic"))
    basic = view(api).json()["students"][0]
    assert [m["opportunity_id"] for m in basic["matches"]] == [PLAIN_OPPORTUNITY]

    send(api, phone, phone.consent("none"))
    assert "matches" not in view(api).json()["students"][0]


def test_row_17_class_view_reads_a_fixed_class_clock(api, clock):
    clock.advance(timedelta(days=30))
    response = api.get(
        f"/v1/teacher/classes/{DEMO_CLASS}",
        headers=auth(api, username="demo_teacher", password=DEMO_PASSWORD),
    )

    body = response.json()
    assert body["generated_at"].startswith("2026-11-23T11:00:00")
    assert [s["first_name"] for s in body["students"]] == ["Kiran"]
    assert body["students"][0]["stuck_reasons"] == ["inactive"]


def test_row_16_teacher_marks_follow_up_and_students_cannot(api):
    phone = Phone("Asha")
    send(api, phone, phone.join())
    url = f"/v1/teacher/classes/{TEACHER_CLASS}/students/{phone.profile_id}"

    response = api.patch(url, json={"followed_up": True}, headers=auth(api))

    assert response.status_code == 200
    assert response.json()["followed_up"] is True
    send(api, phone, phone.snapshot(applied_total=1))
    assert view(api).json()["students"][0]["followed_up"] is True

    api.patch(url, json={"followed_up": False}, headers=auth(api))
    assert view(api).json()["students"][0]["followed_up"] is False


def test_row_16_patch_refuses_other_fields_and_other_classes(api):
    phone = Phone("Asha")
    send(api, phone, phone.join())
    url = f"/v1/teacher/classes/{TEACHER_CLASS}/students/{phone.profile_id}"

    extra = api.patch(url, json={"followed_up": True, "first_name": "X"}, headers=auth(api))
    assert extra.status_code == 422

    missing = api.patch(
        f"/v1/teacher/classes/{TEACHER_CLASS}/students/{Phone().profile_id}",
        json={"followed_up": True},
        headers=auth(api),
    )
    assert missing.status_code == 404
