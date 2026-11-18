"""GET /health (CONTRACTS §6.3). It touches no database and no LLM, so it stays fast."""

from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Request
from pydantic import BaseModel

from server.app import API_VERSION

router = APIRouter(tags=["health"])


class HealthResponse(BaseModel):
    status: Literal["ok"]
    version: str
    pack_id: str | None
    pack_hash: str | None


@router.get("/health", summary="Is the API up, and which data pack does it hold?")
def health(request: Request) -> HealthResponse:
    pack = request.app.state.pack
    return HealthResponse(
        status="ok",
        version=API_VERSION,
        pack_id=pack.pack_id if pack else None,
        pack_hash=pack.pack_hash if pack else None,
    )
