"""Demo class status and reset (CONTRACTS §6.7, DEM-1)."""

from __future__ import annotations

from fastapi import APIRouter
from pydantic import BaseModel

from server.app.demo import demo_status, reset_demo_class
from server.app.deps import DbDep, rate_limited
from server.app.tokens import DemoTeacherDep

router = APIRouter(prefix="/v1/demo", tags=["demo"])


class DemoStatus(BaseModel):
    class_code: str
    clock: str
    is_clean: bool
    seeded_stuck_present: bool
    student_count: int


@router.get(
    "/status", summary="Demo class state for preflight", dependencies=[rate_limited("demo")]
)
def status(db: DbDep) -> DemoStatus:
    with db.connection() as conn:
        return DemoStatus(**demo_status(conn))


@router.post("/reset", summary="Reset the demo class", dependencies=[rate_limited("demo")])
def reset(db: DbDep, _: DemoTeacherDep) -> DemoStatus:
    """Idempotent. Deletes everything in the demo class and restores the seeded student."""
    with db.connection() as conn:
        reset_demo_class(conn)
        return DemoStatus(**demo_status(conn))
