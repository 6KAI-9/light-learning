"""The ASGI entry point: `uvicorn server.app.main:app`."""

from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from server.app import API_VERSION
from server.app.config import Settings
from server.app.errors import install_error_handlers
from server.app.packs import load_pack
from server.app.routes_health import router as health_router

DESCRIPTION = (
    "Sync, teacher view and online extras for Light Learning. "
    "The core student flow runs on the phone and never needs this API."
)


def create_app(settings: Settings | None = None) -> FastAPI:
    resolved = settings if settings is not None else Settings.from_env()
    app = FastAPI(title="Light Learning API", version=API_VERSION, description=DESCRIPTION)
    app.state.settings = resolved
    app.state.pack = load_pack(resolved.pack_dir)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(resolved.allowed_origins),
        allow_methods=["GET", "POST", "PUT", "PATCH"],
        allow_headers=["Authorization", "Content-Type"],
    )
    install_error_handlers(app)
    app.include_router(health_router)
    return app


app = create_app()
