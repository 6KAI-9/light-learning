"""GET /health and the conventions every endpoint shares (CONTRACTS §6, §6.2, §6.3)."""

from __future__ import annotations

import time
from dataclasses import replace

from fastapi.testclient import TestClient

from server.app.main import create_app

FIXTURE_PACK_ID = "fixture_district_one-v1"
FIXTURE_PACK_HASH = "f" * 64


def test_health_reports_ok_with_the_pack_identity(client_for, with_pack):
    response = client_for(with_pack).get("/health")

    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"status", "version", "pack_id", "pack_hash"}
    assert body["status"] == "ok"
    assert body["version"]
    assert body["pack_id"] == FIXTURE_PACK_ID
    assert body["pack_hash"] == FIXTURE_PACK_HASH


def test_health_needs_no_database_llm_or_pack(client_for, settings):
    response = client_for(settings).get("/health")

    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert response.json()["pack_id"] is None
    assert response.json()["pack_hash"] is None


def test_health_does_not_invent_an_identity_for_a_missing_pack(client_for, settings, tmp_path):
    missing = replace(settings, pack_dir=tmp_path / "no-such-pack")

    body = client_for(missing).get("/health").json()

    assert body["status"] == "ok"
    assert body["pack_id"] is None
    assert body["pack_hash"] is None


def test_health_does_not_trust_a_malformed_manifest(client_for, settings, make_pack):
    pack_dir = make_pack()
    (pack_dir / "manifest.json").write_text("{not json", encoding="utf-8")

    body = client_for(replace(settings, pack_dir=pack_dir)).get("/health").json()

    assert body["pack_id"] is None
    assert body["pack_hash"] is None


def test_health_answers_within_one_second_when_warm(client_for, with_pack):
    client = client_for(with_pack)
    client.get("/health")

    started = time.perf_counter()
    response = client.get("/health")

    assert response.status_code == 200
    assert time.perf_counter() - started < 1.0


def test_openapi_document_and_docs_are_published(client_for, settings):
    client = client_for(settings)

    document = client.get("/openapi.json")

    assert document.status_code == 200
    assert "/health" in document.json()["paths"]
    assert client.get("/docs").status_code == 200


def test_unknown_path_uses_the_contract_error_shape(client_for, settings):
    response = client_for(settings).get("/no-such-path")

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"
    assert response.json()["error"]["message"]
    assert "no-such-path" not in response.text


def test_wrong_method_uses_the_contract_error_shape(client_for, settings):
    response = client_for(settings).post("/health")

    assert response.status_code == 405
    assert set(response.json()) == {"error"}


def test_unexpected_failure_uses_the_contract_error_shape_and_hides_the_cause(settings):
    app = create_app(settings)

    @app.get("/boom")
    def boom() -> None:
        raise RuntimeError("secret detail from a request body")

    response = TestClient(app, raise_server_exceptions=False).get("/boom")

    assert response.status_code == 500
    assert response.json()["error"]["code"] == "internal_error"
    assert "secret detail" not in response.text


def test_cors_allows_only_configured_origins(client_for, settings):
    allowed = "https://app.fixture.invalid"
    client = client_for(replace(settings, allowed_origins=(allowed,)))

    ok = client.get("/health", headers={"Origin": allowed})
    refused = client.get("/health", headers={"Origin": "https://other.fixture.invalid"})

    assert ok.headers["access-control-allow-origin"] == allowed
    assert "access-control-allow-origin" not in refused.headers


def test_cors_preflight_allows_the_bearer_header_for_a_configured_origin(client_for, settings):
    allowed = "https://app.fixture.invalid"
    client = client_for(replace(settings, allowed_origins=(allowed,)))

    response = client.options(
        "/health",
        headers={
            "Origin": allowed,
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "authorization",
        },
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == allowed
    assert "authorization" in response.headers["access-control-allow-headers"].lower()
