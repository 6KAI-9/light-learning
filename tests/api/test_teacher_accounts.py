"""Teacher sign-up and log-in (AUTH-3, row 49, CONTRACTS §6.5, §6.11, ADR-0040)."""

from __future__ import annotations

from datetime import timedelta
from pathlib import Path

from api_support import TEACHER_CLASS, dump_database
from teacher_support import (
    PROFILE_KEYS,
    SIGNUP,
    STRONG_PASSWORD,
    bearer,
    error_code,
    log_in,
    sign_up,
)

from server.app.accounts import create_class

CONFIG_DIR = Path(__file__).resolve().parents[2] / "server" / "config"


def test_row_49_sign_up_creates_a_teacher_profile_and_no_token(api):
    response = sign_up(api)

    assert response.status_code == 201
    body = response.json()
    assert set(body) == PROFILE_KEYS
    assert body["name"] == SIGNUP["name"]
    assert body["designation"] == "teacher"
    assert body["email"] == SIGNUP["email"]
    assert body["verification"] == {"kind": "none", "detail": None}
    assert body["office_hours"] is None
    assert body["classes"] == []
    text = response.text
    assert "access_token" not in text
    assert STRONG_PASSWORD not in text
    assert "password" not in body


def test_row_49_sign_up_then_log_in_gives_a_12_hour_teacher_token(api):
    sign_up(api)

    response = log_in(api, SIGNUP["email"])

    assert response.status_code == 200
    body = response.json()
    assert body["role"] == "teacher"
    assert body["token_type"] == "bearer"
    assert body["expires_in"] == 43200
    assert body["access_token"]


def test_row_49_the_email_is_the_username_and_matches_any_letter_case(api):
    sign_up(api, email="Meena.Fixture@Example.TEST")

    assert log_in(api, "meena.fixture@example.test").status_code == 200
    assert log_in(api, "MEENA.FIXTURE@EXAMPLE.TEST").status_code == 200
    assert sign_up(api).status_code == 409


def test_row_49_wrong_password_and_unknown_email_look_the_same(api):
    sign_up(api)

    wrong = log_in(api, SIGNUP["email"], "not-the-password")
    unknown = log_in(api, "nobody@example.test", "not-the-password")

    assert wrong.status_code == unknown.status_code == 400
    assert wrong.json() == unknown.json()
    assert wrong.json()["error"] == "invalid_grant"


def test_row_49_a_second_sign_up_with_the_same_email_is_409_and_echoes_nothing(api):
    assert sign_up(api).status_code == 201

    response = sign_up(api, name="FIXTURE Someone Else")

    assert response.status_code == 409
    assert error_code(response) == "email_taken"
    assert SIGNUP["email"] not in response.text
    assert "Someone Else" not in response.text


def test_row_49_a_password_under_10_characters_is_422_weak_password(api):
    response = sign_up(api, password="Ab1!xyz89")

    assert response.status_code == 422
    assert error_code(response) == "weak_password"
    assert "Ab1!xyz89" not in response.text
    assert log_in(api, SIGNUP["email"], "Ab1!xyz89").status_code == 400


def test_row_49_a_password_of_exactly_10_characters_is_accepted(api):
    assert sign_up(api, password="Ab1!xyz890").status_code == 201


def test_row_49_a_common_password_is_422_weak_password_in_any_letter_case(api):
    for password in ("password123", "Password123", "QWERTYUIOP"):
        response = sign_up(api, password=password)

        assert response.status_code == 422, password
        assert error_code(response) == "weak_password"
        assert password not in response.text


def test_row_49_the_common_password_list_lives_in_server_config():
    lines = (CONFIG_DIR / "common_passwords.txt").read_text(encoding="utf-8").splitlines()
    entries = [line.strip() for line in lines if line.strip() and not line.startswith("#")]

    assert len(entries) >= 50
    assert all(len(entry) >= 10 for entry in entries)


def test_row_49_a_missing_or_unknown_field_is_422_and_echoes_nothing(api):
    missing = sign_up(api, institution=...)
    extra = sign_up(api, role="admin")
    secret_key = sign_up(api, sneaky_field_name="sneaky-value")

    for response in (missing, extra, secret_key):
        assert response.status_code == 422
        assert error_code(response) == "invalid_request"
    assert "sneaky" not in secret_key.text
    assert "admin" not in extra.text
    assert api.get("/v1/teacher/classes").status_code == 401


def test_row_49_bad_choices_and_lengths_are_422_and_echo_nothing(api):
    cases = [
        {"designation": "wizard-designation"},
        {"institution_type": "castle-institution"},
        {"district": "atlantis-district"},
        {"email": "not-an-email"},
        {"name": ""},
        {"name": "x" * 81},
        {"institution": "y" * 121},
    ]
    for overrides in cases:
        response = sign_up(api, **overrides)

        assert response.status_code == 422, overrides
        assert error_code(response) == "invalid_request"
        for value in overrides.values():
            assert not value or value not in response.text


def test_row_49_the_password_is_stored_only_as_an_argon2id_hash(api, database_url):
    sign_up(api)

    with api.app.state.db.connection() as conn:
        row = conn.execute(
            "SELECT password_hash FROM accounts WHERE username = %s", (SIGNUP["email"],)
        ).fetchone()
    assert row["password_hash"].startswith("$argon2id$")
    assert STRONG_PASSWORD not in dump_database(database_url)


def test_row_49_the_sixth_log_in_attempt_in_ten_minutes_is_429_with_retry_after(api, clock):
    sign_up(api)
    for _ in range(5):
        assert log_in(api, SIGNUP["email"], "not-the-password").status_code == 400

    response = log_in(api, SIGNUP["email"], "not-the-password")

    assert response.status_code == 429
    assert error_code(response) == "rate_limited"
    assert response.json()["error"]["message"]
    assert int(response.headers["Retry-After"]) == 600
    # The right password is refused too while the limit holds.
    assert log_in(api, SIGNUP["email"]).status_code == 429


def test_row_49_the_limit_is_per_username_and_ignores_letter_case(api):
    sign_up(api)
    sign_up(api, email="other.fixture@example.test")
    for email in ("meena.fixture@example.test", "MEENA.fixture@example.test"):
        for _ in range(2):
            log_in(api, email, "not-the-password")
    log_in(api, SIGNUP["email"].upper(), "not-the-password")

    assert log_in(api, SIGNUP["email"]).status_code == 429
    assert log_in(api, "other.fixture@example.test").status_code == 200


def test_row_49_the_limit_clears_after_ten_minutes_on_the_injected_clock(api, clock):
    sign_up(api)
    for _ in range(5):
        log_in(api, SIGNUP["email"], "not-the-password")
    assert log_in(api, SIGNUP["email"]).status_code == 429

    clock.advance(timedelta(minutes=9, seconds=59))
    assert log_in(api, SIGNUP["email"]).status_code == 429
    clock.advance(timedelta(seconds=2))

    assert log_in(api, SIGNUP["email"]).status_code == 200


def test_row_49_retry_after_counts_down_with_the_clock(api, clock):
    sign_up(api)
    for _ in range(5):
        log_in(api, SIGNUP["email"], "not-the-password")
    clock.advance(timedelta(minutes=4))

    response = log_in(api, SIGNUP["email"])

    assert int(response.headers["Retry-After"]) == 360


def test_row_49_a_token_lasts_12_hours_on_the_injected_clock(api, clock):
    sign_up(api)
    headers = bearer(api)
    clock.advance(timedelta(hours=11, minutes=59))
    assert api.get("/v1/teacher/classes", headers=headers).status_code == 200

    clock.advance(timedelta(minutes=2))
    response = api.get("/v1/teacher/classes", headers=headers)

    assert response.status_code == 401
    assert error_code(response) == "token_expired"


def test_row_49_a_teacher_sees_only_the_classes_they_own(api):
    sign_up(api)
    sign_up(api, email="other.fixture@example.test", name="FIXTURE Other Teacher")
    with api.app.state.db.connection() as conn:
        create_class(conn, "246810", "FIXTURE Meena's class", SIGNUP["email"])
    mine, theirs = bearer(api), bearer(api, "other.fixture@example.test")

    assert [
        c["class_code"] for c in api.get("/v1/teacher/classes", headers=mine).json()["classes"]
    ] == ["246810"]
    assert api.get("/v1/teacher/classes", headers=theirs).json() == {"classes": []}
    assert api.get("/v1/teacher/classes/246810", headers=mine).status_code == 200
    assert api.get("/v1/teacher/classes/246810", headers=theirs).status_code == 404
    assert api.get(f"/v1/teacher/classes/{TEACHER_CLASS}", headers=mine).status_code == 404


def test_row_49_successful_log_ins_never_count_toward_the_limit(api):
    sign_up(api)

    for _ in range(8):
        assert log_in(api, SIGNUP["email"]).status_code == 200


def test_row_49_a_successful_log_in_clears_that_usernames_failures(api):
    sign_up(api)
    for _ in range(4):
        log_in(api, SIGNUP["email"], "not-the-password")
    assert log_in(api, SIGNUP["email"]).status_code == 200

    for _ in range(5):
        assert log_in(api, SIGNUP["email"], "not-the-password").status_code == 400
    assert log_in(api, SIGNUP["email"], "not-the-password").status_code == 429


def test_row_49_five_failures_then_a_sixth_attempt_is_429_with_retry_after(api):
    sign_up(api)
    for _ in range(5):
        assert log_in(api, SIGNUP["email"], "not-the-password").status_code == 400

    response = log_in(api, SIGNUP["email"])

    assert response.status_code == 429
    assert error_code(response) == "rate_limited"
    assert int(response.headers["Retry-After"]) == 600
