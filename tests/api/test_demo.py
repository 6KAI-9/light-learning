"""The demo class on its fixed clock (DEM-1, DEM-2, CONTRACTS §6.7)."""

from __future__ import annotations

from api_support import DEMO_CLASS, DEMO_PASSWORD, Phone, count, send
from test_teacher import auth

SEED_PROFILE = "6f1d2c3e-8a4b-4c5d-9e6f-0a1b2c3d4e5f"


def demo_headers(api):
    return auth(api, username="demo_teacher", password=DEMO_PASSWORD)


def join_demo(api, name="Asha"):
    phone = Phone(name)
    send(api, phone, phone.join(DEMO_CLASS), phone.consent("basic"), phone.result())
    return phone


def test_row_27_status_of_a_fresh_server_is_clean_with_the_stuck_student(api):
    response = api.get("/v1/demo/status")

    assert response.status_code == 200
    assert response.json() == {
        "class_code": DEMO_CLASS,
        "clock": "2026-11-23T11:00:00+05:30",
        "is_clean": True,
        "seeded_stuck_present": True,
        "student_count": 1,
    }


def test_row_27_status_needs_no_sign_in_and_names_no_one(api):
    response = api.get("/v1/demo/status")

    assert response.status_code == 200
    assert "Kiran" not in response.text


def test_row_27_seeded_student_is_inactive_more_than_seven_days_before_the_clock(api):
    body = api.get(f"/v1/teacher/classes/{DEMO_CLASS}", headers=demo_headers(api)).json()

    kiran = body["students"][0]
    assert kiran["first_name"] == "Kiran"
    assert kiran["stuck_reasons"] == ["inactive"]
    assert kiran["last_active_at"] == "2026-11-15T11:00:00+05:30"
    assert kiran["consent_level"] == "none"
    assert kiran["applied_total"] == 0


def test_row_27_a_student_joining_the_demo_class_makes_it_not_clean(api):
    join_demo(api)

    status = api.get("/v1/demo/status").json()

    assert status["is_clean"] is False
    assert status["student_count"] == 2
    assert status["seeded_stuck_present"] is True


def test_row_27_reset_removes_students_events_and_results_and_restores_the_seed(api):
    phone = join_demo(api)
    events_before = count(api, "sync_events")
    assert events_before > 0

    response = api.post("/v1/demo/reset", headers=demo_headers(api))

    assert response.status_code == 200
    assert response.json() == api.get("/v1/demo/status").json()
    assert response.json()["is_clean"] is True
    assert response.json()["student_count"] == 1
    assert count(api, "sync_events") == 0
    assert count(api, "student_opportunities") == 0
    body = api.get(f"/v1/teacher/classes/{DEMO_CLASS}", headers=demo_headers(api)).json()
    assert [s["profile_id"] for s in body["students"]] == [SEED_PROFILE]
    assert phone.profile_id not in str(body)


def test_row_27_reset_restores_a_changed_or_missing_seed_student(api):
    headers = demo_headers(api)
    url = f"/v1/teacher/classes/{DEMO_CLASS}/students/{SEED_PROFILE}"
    api.patch(url, json={"followed_up": True}, headers=headers)
    assert api.get("/v1/demo/status").json()["is_clean"] is False

    api.post("/v1/demo/reset", headers=headers)
    assert api.get("/v1/demo/status").json()["is_clean"] is True

    with api.app.state.db.connection() as conn:
        conn.execute("DELETE FROM students WHERE profile_id = %s", (SEED_PROFILE,))
    assert api.get("/v1/demo/status").json()["seeded_stuck_present"] is False

    api.post("/v1/demo/reset", headers=headers)
    assert api.get("/v1/demo/status").json()["seeded_stuck_present"] is True


def test_row_27_reset_twice_gives_the_same_result(api):
    headers = demo_headers(api)
    first = api.post("/v1/demo/reset", headers=headers)
    second = api.post("/v1/demo/reset", headers=headers)

    assert first.status_code == second.status_code == 200
    assert first.json() == second.json()


def test_row_27_reset_leaves_other_classes_alone(api):
    other = Phone("Zoya")
    send(api, other, other.join())

    api.post("/v1/demo/reset", headers=demo_headers(api))

    assert count(api, "sync_events") == 1
    assert [
        s["first_name"]
        for s in api.get("/v1/teacher/classes/123456", headers=auth(api)).json()["students"]
    ] == ["Zoya"]


def test_row_27_reset_needs_the_demo_teacher(api):
    assert api.post("/v1/demo/reset").status_code == 401
    assert api.post("/v1/demo/reset", headers=auth(api)).status_code == 403


def test_row_27_old_event_ids_do_not_block_new_events_after_reset(api):
    phone = join_demo(api)
    api.post("/v1/demo/reset", headers=demo_headers(api))

    again = Phone("Asha")
    again.profile_id = phone.profile_id
    results = send(api, again, again.join(DEMO_CLASS))

    assert results[0]["result"] == "accepted"
