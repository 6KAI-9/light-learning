"""Shared fixtures for the API tests.

Everything here is clearly fake (CONTRACTS §7.1). Nothing is a real scheme, amount or date.
"""

from __future__ import annotations

import json
from collections.abc import Callable, Iterator
from dataclasses import replace
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from server.app.config import Settings
from server.app.main import create_app


@pytest.fixture
def make_pack(tmp_path: Path) -> Callable[..., Path]:
    """Write a minimal fixture data pack and return its directory."""

    def _make(pack_id: str = "fixture_district_one-v1", content_hash: str = "f" * 64) -> Path:
        pack_dir = tmp_path / pack_id
        pack_dir.mkdir()
        manifest = {
            "schema_version": 1,
            "pack_id": pack_id,
            "district": "fixture_district_one",
            "version": 1,
            "content_hash": content_hash,
            "files": [],
            "fixture": True,
        }
        (pack_dir / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
        return pack_dir

    return _make


@pytest.fixture
def settings() -> Settings:
    """Settings with every optional service absent: the server must still start."""
    return Settings()


@pytest.fixture
def client_for() -> Iterator[Callable[[Settings], TestClient]]:
    """Build a started TestClient for the given settings; all are closed at teardown."""
    clients: list[TestClient] = []

    def _client(settings: Settings) -> TestClient:
        client = TestClient(create_app(settings), raise_server_exceptions=False)
        client.__enter__()
        clients.append(client)
        return client

    yield _client
    for client in clients:
        client.__exit__(None, None, None)


@pytest.fixture
def with_pack(settings: Settings, make_pack: Callable[..., Path]) -> Settings:
    return replace(settings, pack_dir=make_pack())
