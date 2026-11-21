"""Helpers for the teacher sign-up and profile tests. All values are clearly fake."""

from __future__ import annotations

from typing import Any

from api_support import FIXTURE_DISTRICT

STRONG_PASSWORD = "fixture-sign-up-password-1"

SIGNUP: dict[str, Any] = {
    "name": "FIXTURE Meena Rao",
    "designation": "teacher",
    "institution": "FIXTURE Government High School",
    "institution_type": "school",
    "district": FIXTURE_DISTRICT,
    "email": "meena.fixture@example.test",
    "password": STRONG_PASSWORD,
}

PROFILE_KEYS = {
    "name",
    "designation",
    "institution",
    "institution_type",
    "district",
    "email",
    "verification",
    "office_hours",
    "classes",
}


def sign_up(client, **overrides):
    body = {**SIGNUP, **overrides}
    for key in [k for k, v in body.items() if v is ...]:
        del body[key]
    return client.post("/v1/teachers", json=body)


def log_in(client, username: str, password: str = STRONG_PASSWORD):
    return client.post(
        "/v1/auth/token",
        data={"grant_type": "password", "username": username, "password": password},
    )


def bearer(client, username: str = SIGNUP["email"], password: str = STRONG_PASSWORD):
    response = log_in(client, username, password)
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def error_code(response) -> str:
    return response.json()["error"]["code"]
