"""The server enforces the field permissions itself (SYN-2, FAM-3, CONTRACTS §5.4, §6.4)."""

from __future__ import annotations

import pytest
from api_support import (
    FLAGGED_CONDITION,
    FLAGGED_OPPORTUNITY,
    PLAIN_CONDITION,
    PLAIN_OPPORTUNITY,
    Phone,
    count_real_students,
    dump_database,
    gap,
    outcomes,
    post_events,
    send,
)

FORBIDDEN_FIELDS = [
    "caste",
    "income",
    "disability",
    "religion",
    "minority",
    "documents_held",
    "checklist_ticks",
    "birth_month",
    "age",
    "gender",
    "education_stage",
    "can_relocate",
    "granted_by",
    "interest_cards",
    "heard_of_this",
    "pin",
    "salt",
    "device_id",
    "question",
    "opportunity_id",
]
MARKER = "FIXTUREMARKERVALUE"


def joined_phone(api, level=None):
    phone = Phone()
    events = [phone.join()]
    if level:
        events.append(phone.consent(level))
    assert set(outcomes(send(api, phone, *events))) == {"accepted"}
    return phone


def stored_opportunities(api):
    with api.app.state.db.connection() as conn:
        rows = conn.execute("SELECT opportunity_id FROM student_opportunities").fetchall()
    return {row["opportunity_id"] for row in rows}


@pytest.mark.parametrize("field", FORBIDDEN_FIELDS)
def test_row_15_forbidden_field_in_a_snapshot_is_refused_and_not_stored(api, database_url, field):
    phone = joined_phone(api)

    results = send(api, phone, phone.snapshot(**{field: MARKER}))

    assert outcomes(results) == ["invalid_event"]
    assert results[0]["retryable"] is False
    assert MARKER not in dump_database(database_url)


@pytest.mark.parametrize("field", FORBIDDEN_FIELDS)
def test_row_15_forbidden_field_in_class_joined_is_refused(api, database_url, field):
    phone = Phone()
    event = phone.join()
    event["payload"][field] = MARKER

    assert outcomes(send(api, phone, event)) == ["invalid_event"]
    assert count_real_students(api) == 0
    assert MARKER not in dump_database(database_url)


@pytest.mark.parametrize("field", FORBIDDEN_FIELDS)
def test_row_15_forbidden_field_on_the_event_envelope_is_refused(api, database_url, field):
    phone = joined_phone(api)
    event = phone.snapshot()
    event[field] = MARKER

    assert outcomes(send(api, phone, event)) == ["invalid_event"]
    assert MARKER not in dump_database(database_url)


def test_row_15_forbidden_field_on_the_request_refuses_it_without_echo(api, database_url):
    phone = Phone()
    body = {"profile_id": phone.profile_id, "events": [phone.join()], "caste": MARKER}

    response = api.post("/v1/sync", json=body)

    assert response.status_code == 422
    assert MARKER not in response.text
    assert "caste" not in response.text
    assert MARKER not in dump_database(database_url)


def test_row_15_granted_by_never_reaches_the_server(api, database_url):
    phone = joined_phone(api)
    event = phone.consent("basic")
    event["payload"]["granted_by"] = "parent_guardian"

    assert outcomes(send(api, phone, event)) == ["invalid_event"]
    assert "parent_guardian" not in dump_database(database_url)


@pytest.mark.parametrize(
    "build",
    [
        lambda p: p.result(PLAIN_OPPORTUNITY),
        lambda p: p.result(FLAGGED_OPPORTUNITY),
        lambda p: p.cleared(PLAIN_OPPORTUNITY),
        lambda p: p.applied(PLAIN_OPPORTUNITY),
        lambda p: p.applied(FLAGGED_OPPORTUNITY),
    ],
)
def test_row_15_default_settings_store_no_opportunity_id(api, database_url, build):
    phone = joined_phone(api)

    results = send(api, phone, build(phone))

    assert outcomes(results) == ["consent_required"]
    assert results[0]["retryable"] is False
    dump = dump_database(database_url)
    assert "opp_" not in dump
    assert "cond_" not in dump
    assert "doc_" not in dump


@pytest.mark.parametrize("name", ["opp_fixture_a", "cond_fixture_a1", "doc_fixture", "Asha1", ""])
def test_row_15_an_id_cannot_be_smuggled_through_the_first_name(api, name):
    phone = Phone(name)

    assert outcomes(send(api, phone, phone.join())) == ["invalid_event"]
    assert count_real_students(api) == 0


def test_row_15_an_id_cannot_be_smuggled_through_the_notice_key(api, database_url):
    phone = joined_phone(api)
    event = phone.consent("basic")
    event["payload"]["notice_key"] = PLAIN_OPPORTUNITY

    assert outcomes(send(api, phone, event)) == ["invalid_event"]
    assert PLAIN_OPPORTUNITY not in dump_database(database_url)


def test_row_15_an_id_cannot_be_smuggled_through_a_timestamp(api, database_url):
    phone = joined_phone(api)

    results = send(api, phone, phone.snapshot(last_active_at=PLAIN_OPPORTUNITY))

    assert outcomes(results) == ["invalid_event"]
    assert PLAIN_OPPORTUNITY not in dump_database(database_url)


def test_row_15_basic_consent_allows_an_unflagged_opportunity(api):
    phone = joined_phone(api, "basic")

    results = send(api, phone, phone.result(gaps=[gap()]), phone.applied())

    assert outcomes(results) == ["accepted", "accepted"]
    assert stored_opportunities(api) == {PLAIN_OPPORTUNITY}


@pytest.mark.parametrize(
    "build",
    [
        lambda p: p.result(FLAGGED_OPPORTUNITY),
        lambda p: p.cleared(FLAGGED_OPPORTUNITY),
        lambda p: p.applied(FLAGGED_OPPORTUNITY),
    ],
)
def test_row_15_basic_consent_refuses_a_flagged_opportunity(api, database_url, build):
    phone = joined_phone(api, "basic")

    results = send(api, phone, build(phone))

    assert outcomes(results) == ["full_consent_required"]
    assert results[0]["retryable"] is False
    assert FLAGGED_OPPORTUNITY not in dump_database(database_url)


def test_full_consent_allows_a_flagged_opportunity(api):
    phone = joined_phone(api, "full")
    gaps = [gap(FLAGGED_CONDITION, "action")]

    assert outcomes(send(api, phone, phone.result(FLAGGED_OPPORTUNITY, gaps=gaps))) == ["accepted"]
    assert stored_opportunities(api) == {FLAGGED_OPPORTUNITY}


@pytest.mark.parametrize("level", ["basic", "full"])
def test_not_eligible_is_never_accepted_at_any_level(api, database_url, level):
    phone = joined_phone(api, level)

    results = send(api, phone, phone.result(status="not_eligible"))

    assert outcomes(results) == ["invalid_event"]
    assert PLAIN_OPPORTUNITY not in dump_database(database_url)


def test_an_opportunity_outside_the_pack_is_refused(api):
    phone = joined_phone(api, "full")

    assert outcomes(send(api, phone, phone.result("opp_fixture_invented"))) == [
        "unknown_opportunity"
    ]


def test_with_no_pack_every_opportunity_is_refused(client_for, full_settings, clock):
    from dataclasses import replace

    client = client_for(replace(full_settings, pack_dir=None), clock)
    phone = Phone()
    send(client, phone, phone.join("000000"), phone.consent("full"))

    assert outcomes(send(client, phone, phone.result())) == ["unknown_opportunity"]


def test_a_gap_must_belong_to_its_opportunity(api):
    phone = joined_phone(api, "full")
    wrong = [gap(FLAGGED_CONDITION)]

    assert outcomes(send(api, phone, phone.result(PLAIN_OPPORTUNITY, gaps=wrong))) == [
        "invalid_event"
    ]


@pytest.mark.parametrize(
    "bad_gap",
    [
        {"fix_type": "cannot_change", "step_key": f"cond.{PLAIN_CONDITION}.step"},
        {"fix_type": "document", "step_key": "free text"},
        {"fix_type": "document", "step_key": f"cond.{PLAIN_CONDITION}.step", "caste": "x"},
    ],
)
def test_a_gap_carries_only_a_fix_type_and_step_key(api, bad_gap):
    phone = joined_phone(api, "basic")

    assert outcomes(send(api, phone, phone.result(gaps=[bad_gap]))) == ["invalid_event"]


@pytest.mark.parametrize(
    ("start", "lower_to", "remaining"),
    [
        ("full", "basic", {PLAIN_OPPORTUNITY}),
        ("full", "none", set()),
        ("basic", "none", set()),
    ],
)
def test_lowering_consent_deletes_records_above_the_new_level(api, start, lower_to, remaining):
    phone = joined_phone(api, "full")
    events = [phone.result(PLAIN_OPPORTUNITY), phone.result(FLAGGED_OPPORTUNITY)]
    send(api, phone, *events)
    if start == "basic":
        send(api, phone, phone.consent("basic"))

    assert outcomes(send(api, phone, phone.consent(lower_to))) == ["accepted"]

    assert stored_opportunities(api) == remaining


def test_an_older_consent_event_arriving_late_changes_nothing(api):
    phone = joined_phone(api)
    older = phone.consent("none")
    newer = phone.consent("full")
    send(api, phone, newer, older)
    event = phone.result(FLAGGED_OPPORTUNITY)

    assert outcomes(send(api, phone, event)) == ["accepted"]
    assert stored_opportunities(api) == {FLAGGED_OPPORTUNITY}


def test_a_resent_result_after_withdrawal_is_a_duplicate_and_stays_deleted(api):
    phone = joined_phone(api, "basic")
    result = phone.result()
    send(api, phone, result)
    send(api, phone, phone.consent("none"))

    assert outcomes(send(api, phone, result)) == ["duplicate"]
    assert stored_opportunities(api) == set()


def test_the_event_log_keeps_no_payload(api, database_url):
    phone = joined_phone(api, "basic")
    send(api, phone, phone.result(gaps=[gap()]))
    send(api, phone, phone.consent("none"))

    dump = dump_database(database_url)
    assert PLAIN_OPPORTUNITY not in dump
    assert PLAIN_CONDITION not in dump


def test_rejections_never_echo_submitted_values(api):
    phone = joined_phone(api)
    event = phone.snapshot(journey_stage=MARKER)

    response = post_events(api, phone, event)

    assert MARKER not in response.text


def test_wrong_schema_version_is_invalid(api):
    phone = joined_phone(api)

    assert outcomes(send(api, phone, phone.join(schema_version=2))) == ["invalid_event"]


def test_unknown_event_type_is_invalid(api):
    phone = joined_phone(api)

    assert outcomes(send(api, phone, phone.event("profile_dump", {"caste": MARKER}))) == [
        "invalid_event"
    ]


@pytest.mark.parametrize(
    "fields",
    [
        {"counts": {"eligible": 1}},
        {"counts": {"eligible": -1, "near": 0, "need_info": 0, "not_eligible": 0}},
        {"counts": {"eligible": 1, "near": 0, "need_info": 0, "not_eligible": 0, "caste": 1}},
        {"applied_total": -1},
        {"applied_total": "1"},
        {"applied_total": True},
        {"near_gap_stuck": "yes"},
        {"last_active_at": "2026-11-20T09:00:00"},
        {"last_active_at": 1_763_000_000},
    ],
)
def test_snapshot_values_are_strictly_checked(api, fields):
    phone = joined_phone(api)

    assert outcomes(send(api, phone, phone.snapshot(**fields))) == ["invalid_event"]
