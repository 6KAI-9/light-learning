"""PostgreSQL access. The database is reached lazily, so the API starts and /health answers without
it, and a database outage is a 503 on the endpoints that need one, never a failed boot."""

from __future__ import annotations

import threading
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from pathlib import Path

import psycopg
from psycopg import Connection
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool, PoolTimeout

from server.app.errors import ApiError

MIGRATIONS_DIR = Path(__file__).parent / "migrations"
_MIGRATION_LOCK = 7_203_114_501
_WAIT_SECONDS = 3.0

Row = dict
DbConnection = Connection[Row]


def _unavailable() -> ApiError:
    return ApiError(503, "service_unavailable", "The service is unavailable. Try again later.")


def migrate(conn: DbConnection) -> None:
    """Apply numbered migrations once, safely when several server processes start together."""
    with conn.transaction():
        conn.execute("SELECT pg_advisory_xact_lock(%s)", (_MIGRATION_LOCK,))
        conn.execute("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY)")
        rows = conn.execute("SELECT name FROM schema_migrations").fetchall()
        applied = {row["name"] for row in rows}
        for path in sorted(MIGRATIONS_DIR.glob("*.sql")):
            if path.name not in applied:
                conn.execute(path.read_text(encoding="utf-8"))  # type: ignore[arg-type]
                conn.execute("INSERT INTO schema_migrations (name) VALUES (%s)", (path.name,))


class Database:
    def __init__(self, url: str | None, prepare: Callable[[DbConnection], None]) -> None:
        self._prepare = prepare
        self._lock = threading.Lock()
        self._opened = False
        self._ready = False
        self._pool: ConnectionPool[DbConnection] | None = None
        if url:
            self._pool = ConnectionPool(
                url,
                min_size=1,
                max_size=8,
                open=False,
                connection_class=Connection[Row],
                kwargs={"autocommit": True, "row_factory": dict_row},
            )

    def _ensure_ready(self, pool: ConnectionPool[DbConnection]) -> None:
        if self._ready:
            return
        with self._lock:
            if self._ready:
                return
            if not self._opened:
                pool.open(wait=False)
                self._opened = True
            pool.wait(timeout=_WAIT_SECONDS)
            with pool.connection(timeout=_WAIT_SECONDS) as conn:
                migrate(conn)
                self._prepare(conn)
            self._ready = True

    @contextmanager
    def connection(self) -> Iterator[DbConnection]:
        """A pooled autocommit connection. Group writes with `conn.transaction()`."""
        if self._pool is None:
            raise _unavailable()
        try:
            self._ensure_ready(self._pool)
            with self._pool.connection(timeout=_WAIT_SECONDS) as conn:
                yield conn
        except (PoolTimeout, psycopg.OperationalError) as exc:
            raise _unavailable() from exc

    def close(self) -> None:
        if self._pool is not None and self._opened:
            self._pool.close()
