"""POST /v1/sync: idempotent delivery and class joining (SYN-1, TCH-0, CONTRACTS §6.4)."""

from __future__ import annotations

import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta

import pytest
from api_support import (
    OTHER_CLASS,
    PLAIN_OPPORTUNITY,
    TEACHER_CLASS,
    TEACHER_USERNAME,
    Phone,
    count,
    count_real_students,
    outcomes,
    post_events,
    send,
)

from server.app.accounts import create_class


def student_row(client, phone):
    with client.app.state.db.connection() as conn:
        return conn.execute(
            "SELECT * FROM students WHERE profile_id = %s", (phone.profile_id,)
        ).fetchone()


def test_row_14_double_send_creates_one_record(api):
    phone = Phone()
    joined = phone.join()

    first = send(api, phone, joined)
    second = send(api, phone, joined)

    assert first == [{"event_id": joined["event_id"], "result": "accepted"}]
    assert second == [{"event_id": joined["event_id"], "result": "duplicate"}]
    assert count(api, "sync_events") == 1
    assert count_real_students(api) == 1


def test_row_14_same_event_twice_in_one_request_is_applied_once(api):
    phone = Phone()
    joined = phone.join()

    assert outcomes(send(api, phone, joined, joined)) == ["accepted", "duplicate"]
    assert count(api, "sync_events") == 1


def test_row_14_simultaneous_double_send_is_accepted_exactly_once(api):
    phone = Phone()
    send(api, phone, phone.join())
    snapshot = phone.snapshot(applied_total=1)

    with ThreadPoolExecutor(max_workers=6) as pool:
        batches = list(pool.map(lambda _: send(api, phone, snapshot), range(6)))

    results = [batch[0]["result"] for batch in batches]
    assert sorted(results) == ["accepted"] + ["duplicate"] * 5
    assert count(api, "sync_events") == 2


def test_row_14_a_duplicate_changes_nothing(api):
    phone = Phone()
    early = phone.snapshot(applied_total=1)
    late = phone.snapshot(applied_total=2)
    send(api, phone, phone.join(), early, late)

    assert outcomes(send(api, phone, early)) == ["duplicate"]
    assert student_row(api, phone)["applied_total"] == 2


def test_row_14_events_saved_offline_arrive_after_reconnecting(api):
    phone = Phone()
    queued = [phone.join(), phone.snapshot(journey_stage="learn"), phone.snapshot(applied_total=3)]

    assert outcomes(send(api, phone, *queued)) == ["accepted"] * 3

    row = student_row(api, phone)
    assert row["journey_stage"] == "discover"
    assert row["applied_total"] == 3
    assert row["class_code"] == TEACHER_CLASS


def test_results_come_back_one_per_event_in_the_order_sent(api):
    phone = Phone()
    events = [phone.join(), phone.snapshot(), phone.snapshot()]

    results = send(api, phone, *events)

    assert [r["event_id"] for r in results] == [e["event_id"] for e in events]


def test_each_event_is_handled_independently(api):
    phone = Phone()
    bad = phone.snapshot(journey_stage="not_a_stage")
    good = phone.snapshot(applied_total=4)

    results = send(api, phone, phone.join(), bad, good)

    assert outcomes(results) == ["accepted", "invalid_event", "accepted"]
    assert student_row(api, phone)["applied_total"] == 4


def test_later_change_wins_when_events_arrive_out_of_order(api):
    phone = Phone()
    send(api, phone, phone.join())
    older = phone.snapshot(applied_total=1)
    newer = phone.snapshot(applied_total=2)

    assert outcomes(send(api, phone, newer, older)) == ["accepted", "accepted"]
    assert student_row(api, phone)["applied_total"] == 2


def test_seq_breaks_ties_when_the_clock_does_not_move(api):
    phone = Phone()
    send(api, phone, phone.join())
    first = phone.snapshot(applied_total=1)
    second = phone.snapshot(applied_total=2)
    assert first["occurred_at"] == second["occurred_at"]

    send(api, phone, first, second)

    assert student_row(api, phone)["applied_total"] == 2


def test_occurred_at_outranks_seq(api):
    phone = Phone()
    send(api, phone, phone.join())
    later_time = phone.snapshot(applied_total=1)
    later_time["occurred_at"] = (phone.at + timedelta(hours=1)).isoformat()
    higher_seq = phone.snapshot(applied_total=2)

    send(api, phone, later_time, higher_seq)

    assert student_row(api, phone)["applied_total"] == 1


def test_row_17_student_joins_by_class_code(api):
    phone = Phone("Ravi")

    assert outcomes(send(api, phone, phone.join())) == ["accepted"]

    row = student_row(api, phone)
    assert row["class_code"] == TEACHER_CLASS
    assert row["first_name"] == "Ravi"


def test_row_17_two_students_on_one_phone_join_the_same_class(api):
    first, second = Phone("Lakshmi"), Phone("Ravi")

    send(api, first, first.join())
    send(api, second, second.join())

    assert count_real_students(api) == 2


def test_unknown_class_code_is_refused_for_good(api):
    phone = Phone()

    results = send(api, phone, phone.join("999999"))

    assert results[0]["result"] == "rejected"
    assert results[0]["code"] == "unknown_class_code"
    assert results[0]["retryable"] is False
    assert count_real_students(api) == 0
    assert count(api, "sync_events") == 0


@pytest.mark.parametrize("code", ["12345", "1234567", "12a456", "", "１２３４５６"])
def test_malformed_class_code_is_an_invalid_event(api, code):
    phone = Phone()

    assert outcomes(send(api, phone, phone.join(code))) == ["invalid_event"]


def test_class_code_must_be_a_string(api):
    phone = Phone()
    event = phone.event("class_joined", {"class_code": 123456, "first_name": "Asha"})

    assert outcomes(send(api, phone, event)) == ["invalid_event"]


def test_events_before_joining_can_be_retried(api):
    phone = Phone()
    snapshot = phone.snapshot(applied_total=1)

    results = send(api, phone, snapshot)

    assert results[0]["code"] == "not_in_class"
    assert results[0]["retryable"] is True
    assert count(api, "sync_events") == 0

    assert outcomes(send(api, phone, phone.join(), snapshot)) == ["accepted", "accepted"]
    assert student_row(api, phone)["applied_total"] == 1


def test_a_later_join_moves_the_student(api):
    with api.app.state.db.connection() as conn:
        create_class(conn, OTHER_CLASS, "FIXTURE Other Class", TEACHER_USERNAME)
    phone = Phone()
    send(api, phone, phone.join())

    send(api, phone, phone.join(OTHER_CLASS))

    assert student_row(api, phone)["class_code"] == OTHER_CLASS


def test_an_older_join_arriving_late_does_not_move_the_student(api):
    with api.app.state.db.connection() as conn:
        create_class(conn, OTHER_CLASS, "FIXTURE Other Class", TEACHER_USERNAME)
    phone = Phone()
    older = phone.join(OTHER_CLASS)
    newer = phone.join()

    assert outcomes(send(api, phone, newer, older)) == ["accepted", "accepted"]
    assert student_row(api, phone)["class_code"] == TEACHER_CLASS


def test_an_event_for_another_profile_refuses_the_whole_request(api):
    phone, other = Phone(), Phone()

    response = post_events(api, phone, phone.join(), other.join())

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "invalid_request"
    assert count_real_students(api) == 0


def test_an_event_without_a_usable_id_refuses_the_whole_request(api):
    phone = Phone()

    response = post_events(api, phone, phone.join(event_id="not-a-uuid"))

    assert response.status_code == 422


def test_ids_must_be_version_4_uuids(api):
    phone = Phone()
    version_1 = str(uuid.uuid1())

    response = post_events(api, phone, phone.join(event_id=version_1))

    assert response.status_code == 422


@pytest.mark.parametrize("size", [0, 101])
def test_a_request_carries_1_to_100_events(api, size):
    phone = Phone()
    events = [phone.join() for _ in range(size)]

    assert post_events(api, phone, *events).status_code == 422


def test_a_request_over_256_kb_is_refused(api):
    phone = Phone()
    padding = "x" * (256 * 1024)
    response = api.post(
        "/v1/sync",
        json={"profile_id": phone.profile_id, "events": [phone.join()], "padding": padding},
    )

    assert response.status_code == 413
    assert response.json()["error"]["code"] == "payload_too_large"


def test_a_chunked_request_over_256_kb_is_refused(api):
    def chunks():
        for _ in range(300):
            yield b"x" * 1024

    response = api.post("/v1/sync", content=chunks(), headers={"content-type": "application/json"})

    assert response.status_code == 413


def test_invalid_json_is_refused_without_echoing_it(api):
    response = api.post(
        "/v1/sync", content=b'{"secret_value', headers={"content-type": "application/json"}
    )

    assert response.status_code == 422
    assert "secret_value" not in response.text


def test_sync_without_a_database_is_unavailable_not_a_crash(client_for, with_pack):
    client = client_for(with_pack)
    phone = Phone()

    response = post_events(client, phone, phone.join())

    assert response.status_code == 503
    assert response.json()["error"]["code"] == "service_unavailable"


def test_sync_rate_limit_says_when_to_retry(client_for, full_settings, clock):
    from dataclasses import replace

    client = client_for(replace(full_settings, rate_limit_per_minute=2), clock)
    phone = Phone()

    codes = [post_events(client, phone, phone.snapshot()).status_code for _ in range(3)]

    assert codes == [200, 200, 429]
    limited = post_events(client, phone, phone.snapshot())
    assert limited.json()["error"]["code"] == "rate_limited"
    assert int(limited.headers["retry-after"]) >= 1


def test_the_unknown_opportunity_constant_is_fake():
    assert PLAIN_OPPORTUNITY.startswith("opp_fixture_")
