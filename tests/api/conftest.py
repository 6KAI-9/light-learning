"""Shared fixtures for the API tests.

Everything here is clearly fake (CONTRACTS §7.1). Nothing is a real scheme, amount or date.
Database tests run against a real PostgreSQL: TEST_DATABASE_URL if set, otherwise an embedded
server started for the test session.
"""

from __future__ import annotations

import hashlib
import json
import os
import shutil
import tempfile
import uuid
from collections.abc import Callable, Iterator
from dataclasses import replace
from datetime import datetime
from pathlib import Path

import psycopg
import pytest
from api_support import (
    ADMIN_PASSWORD,
    DEMO_PASSWORD,
    FIXTURE_OPPORTUNITIES,
    SIGNING_KEY,
    START,
    TEACHER_CLASS,
    TEACHER_PASSWORD,
    TEACHER_USERNAME,
    MovableClock,
)
from fastapi.testclient import TestClient
from psycopg import conninfo, sql

from server.app.accounts import create_class, create_teacher
from server.app.config import Settings
from server.app.main import create_app


@pytest.fixture
def make_pack(tmp_path: Path) -> Callable[..., Path]:
    """Write a fixture data pack in the CONTRACTS §3 layout and return its directory."""

    def _make(
        pack_id: str = "fixture_district_one-v1",
        content_hash: str = "f" * 64,
        opportunities: list[dict] | None = None,
    ) -> Path:
        pack_dir = tmp_path / pack_id
        pack_dir.mkdir()
        records = FIXTURE_OPPORTUNITIES if opportunities is None else opportunities
        data = json.dumps(records).encode("utf-8")
        (pack_dir / "opportunities.json").write_bytes(data)
        manifest = {
            "schema_version": 1,
            "pack_id": pack_id,
            "district": "fixture_district_one",
            "version": 1,
            "content_hash": content_hash,
            "files": [
                {
                    "path": "opportunities.json",
                    "bytes": len(data),
                    "sha256": hashlib.sha256(data).hexdigest(),
                }
            ],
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
def clock() -> MovableClock:
    return MovableClock(START)


@pytest.fixture
def client_for() -> Iterator[Callable[..., TestClient]]:
    """Build a started TestClient for the given settings; all are closed at teardown."""
    clients: list[TestClient] = []

    def _client(settings: Settings, clock: MovableClock | None = None) -> TestClient:
        client = TestClient(create_app(settings, clock=clock), raise_server_exceptions=False)
        client.__enter__()
        clients.append(client)
        return client

    yield _client
    for client in clients:
        client.__exit__(None, None, None)


@pytest.fixture
def with_pack(settings: Settings, make_pack: Callable[..., Path]) -> Settings:
    return replace(settings, pack_dir=make_pack())


@pytest.fixture(scope="session")
def postgres_url() -> Iterator[str]:
    configured = os.environ.get("TEST_DATABASE_URL")
    if configured:
        yield configured
        return
    import pixeltable_pgserver

    # A short path: the server's Unix socket lives here and socket paths are length-limited.
    data_dir = tempfile.mkdtemp(prefix="llpg")
    server = pixeltable_pgserver.get_server(Path(data_dir))
    try:
        yield server.get_uri()
    finally:
        server.cleanup()
        shutil.rmtree(data_dir, ignore_errors=True)


@pytest.fixture
def database_url(postgres_url: str) -> Iterator[str]:
    """A new, empty database for one test."""
    name = f"test_{uuid.uuid4().hex}"
    identifier = sql.Identifier(name)
    with psycopg.connect(postgres_url, autocommit=True) as admin:
        admin.execute(sql.SQL("CREATE DATABASE {}").format(identifier))
    yield conninfo.make_conninfo(postgres_url, dbname=name)
    with psycopg.connect(postgres_url, autocommit=True) as admin:
        admin.execute(sql.SQL("DROP DATABASE {} WITH (FORCE)").format(identifier))


@pytest.fixture
def full_settings(database_url: str, make_pack: Callable[..., Path]) -> Settings:
    return Settings(
        database_url=database_url,
        pack_dir=make_pack(),
        token_signing_key=SIGNING_KEY,
        demo_teacher_password=DEMO_PASSWORD,
        admin_password=ADMIN_PASSWORD,
    )


@pytest.fixture
def api(client_for, full_settings: Settings, clock: MovableClock) -> TestClient:
    """The API with a database, a pack, and one ordinary teacher who owns one class."""
    client = client_for(full_settings, clock)
    with client.app.state.db.connection() as conn:
        create_teacher(conn, TEACHER_USERNAME, TEACHER_PASSWORD)
        create_class(conn, TEACHER_CLASS, "FIXTURE Class", TEACHER_USERNAME)
    return client


@pytest.fixture
def now(clock: MovableClock) -> datetime:
    return clock.now()
