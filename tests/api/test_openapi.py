"""The published OpenAPI document matches the running API (SYN-4, row 18)."""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

from fastapi.testclient import TestClient

from server.app.config import Settings
from server.app.main import create_app
from server.openapi_check import PUBLISHED_PATH, find_problems, render

ROOT = Path(__file__).resolve().parents[2]


def running_document() -> dict:
    with TestClient(create_app(Settings())) as client:
        return client.get("/openapi.json").json()


def test_row_18_openapi_json_and_docs_are_served():
    with TestClient(create_app(Settings())) as client:
        assert client.get("/openapi.json").status_code == 200
        assert client.get("/docs").status_code == 200


def test_row_18_the_committed_document_matches_the_running_api():
    assert PUBLISHED_PATH.exists()
    assert find_problems(PUBLISHED_PATH, running_document()) == []


def test_row_18_a_changed_running_api_is_reported():
    document = running_document()
    document["paths"].pop("/v1/sync")

    problems = find_problems(PUBLISHED_PATH, document)

    assert any("does not match" in p for p in problems)


def test_row_18_a_missing_published_file_is_reported(tmp_path):
    problems = find_problems(tmp_path / "nope.json", running_document())

    assert any("missing" in p for p in problems)


def test_row_18_every_contract_endpoint_that_is_built_is_documented():
    paths = running_document()["paths"]

    expected = {
        "/health": "get",
        "/v1/sync": "post",
        "/v1/auth/token": "post",
        "/v1/teacher/classes": "get",
        "/v1/teacher/classes/{class_code}": "get",
        "/v1/teacher/classes/{class_code}/students/{profile_id}": "patch",
        "/v1/demo/status": "get",
        "/v1/demo/reset": "post",
        "/v1/ask": "post",
        "/v1/ask/status": "get",
        "/v1/admin/ask-switch": "put",
    }
    for path, method in expected.items():
        assert method in paths[path], path


def test_row_18_a_document_missing_a_contract_endpoint_is_reported(tmp_path):
    document = running_document()
    document["paths"].pop("/v1/demo/reset")
    published = tmp_path / "openapi.json"
    published.write_text(render(document), encoding="utf-8")

    problems = find_problems(published, document)

    assert any("/v1/demo/reset" in p for p in problems)


def test_row_18_the_password_grant_is_documented_as_a_poc_shortcut():
    text = json.dumps(running_document()["paths"]["/v1/auth/token"])

    assert "RFC 9700" in text
    assert "PoC" in text or "proof-of-concept" in text
    assert "best practice" not in text.replace("not best practice", "")


def test_row_18_the_command_passes_on_the_committed_state():
    result = subprocess.run(
        [sys.executable, "-m", "server.openapi_check"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        timeout=60,
    )

    assert result.returncode == 0, result.stdout + result.stderr


def test_row_18_the_command_fails_when_the_published_file_is_stale(tmp_path):
    stale = tmp_path / "openapi.json"
    stale.write_text("{}", encoding="utf-8")

    result = subprocess.run(
        [sys.executable, "-m", "server.openapi_check", "--published", str(stale)],
        cwd=ROOT,
        capture_output=True,
        text=True,
        timeout=60,
    )

    assert result.returncode == 1


def test_row_49_teacher_account_endpoints_are_documented_with_the_password_flow_caveat():
    document = running_document()
    paths = document["paths"]

    assert "post" in paths["/v1/teachers"]
    assert "get" in paths["/v1/teacher/profile"]
    assert "patch" in paths["/v1/teacher/profile"]
    assert "get" in paths["/v1/classes/{class_code}/teacher"]
    token_text = json.dumps(paths["/v1/auth/token"]["post"])
    assert "RFC 9700" in token_text
    assert "PoC" in token_text or "proof-of-concept" in token_text
    sign_up_text = json.dumps(paths["/v1/teachers"]["post"])
    assert "RFC 9700" in sign_up_text
