"""The real API for end-to-end tests: an embedded PostgreSQL, the fixture data pack, one fixture
teacher who owns class 123456, and the seeded demo class 000000 (with its stuck student, Kiran).
Usage: python tests/e2e/support/e2e_server.py <port>.
Prints READY once it listens. All values are fake."""

from __future__ import annotations

import shutil
import sys
import tempfile
from pathlib import Path

import pixeltable_pgserver
import uvicorn

from server.app.accounts import create_class, create_teacher
from server.app.config import Settings
from server.app.main import create_app

PACK_DIR = Path("tests/fixtures/packs/fixture_district_one-v1").resolve()
TEACHER = ("fixture_teacher", "fixture-teacher-password")
DEMO_TEACHER_PASSWORD = "fixture-demo-password"


def main(port: int) -> None:
    data_dir = tempfile.mkdtemp(prefix="llpg")
    server = pixeltable_pgserver.get_server(Path(data_dir))
    try:
        settings = Settings(
            database_url=server.get_uri(),
            pack_dir=PACK_DIR,
            token_signing_key="fixture-token-signing-key-that-is-long-enough",
            demo_teacher_password=DEMO_TEACHER_PASSWORD,
            admin_password="fixture-admin-password",
        )
        app = create_app(settings)
        with app.state.db.connection() as conn:
            create_teacher(conn, *TEACHER)
            create_class(conn, "123456", "FIXTURE Class", TEACHER[0])
        print("READY", flush=True)
        uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning")
    finally:
        server.cleanup()
        shutil.rmtree(data_dir, ignore_errors=True)


if __name__ == "__main__":
    main(int(sys.argv[1]))
