"""The ASGI entry point: `uvicorn server.app.main:app`."""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import timedelta
from typing import Any

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from server.app import API_VERSION
from server.app.ask_gemini import GeminiProvider
from server.app.ask_provider import AnthropicProvider, AskProvider
from server.app.clock import Clock, SystemClock
from server.app.config import Settings
from server.app.db import Database
from server.app.demo import prepare_database
from server.app.errors import install_error_handlers
from server.app.limits import AttemptLimiter, BodySizeLimit, RateLimiter
from server.app.packs import load_pack
from server.app.routes_ask import router as ask_router
from server.app.routes_auth import router as auth_router
from server.app.routes_demo import router as demo_router
from server.app.routes_health import router as health_router
from server.app.routes_profile import router as profile_router
from server.app.routes_sync import router as sync_router
from server.app.routes_teacher import router as teacher_router

DESCRIPTION = (
    "Sync, teacher view and online extras for Light Learning. "
    "The core student flow runs on the phone and never needs this API."
)


@asynccontextmanager
async def _lifespan(app: FastAPI) -> AsyncIterator[None]:
    yield
    app.state.db.close()


_UNSET: Any = object()
LOGIN_ATTEMPTS = 5  # AUTH-3: per username, per window
LOGIN_ATTEMPT_WINDOW = timedelta(minutes=10)


def _default_provider(settings: Settings) -> AskProvider | None:
    if not settings.llm_api_key:
        return None
    if settings.llm_provider == "gemini":
        return GeminiProvider(settings.llm_api_key, settings.llm_model, settings.llm_base_url)
    return AnthropicProvider(settings.llm_api_key, settings.llm_model, settings.llm_base_url)


def create_app(
    settings: Settings | None = None,
    clock: Clock | None = None,
    ask_provider: AskProvider | None = _UNSET,
) -> FastAPI:
    resolved = settings if settings is not None else Settings.from_env()
    app = FastAPI(
        title="Light Learning API",
        version=API_VERSION,
        description=DESCRIPTION,
        lifespan=_lifespan,
    )
    app.state.settings = resolved
    app.state.clock = clock if clock is not None else SystemClock()
    app.state.pack = load_pack(resolved.pack_dir)
    app.state.ask_provider = _default_provider(resolved) if ask_provider is _UNSET else ask_provider
    app.state.rate_limiter = RateLimiter(resolved.rate_limit_per_minute)
    app.state.login_limiter = AttemptLimiter(
        app.state.clock.now, LOGIN_ATTEMPTS, LOGIN_ATTEMPT_WINDOW
    )
    app.state.db = Database(resolved.database_url, lambda conn: prepare_database(conn, resolved))

    # The last middleware added runs first, so size errors still carry CORS headers.
    app.add_middleware(BodySizeLimit)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(resolved.allowed_origins),
        allow_methods=["GET", "POST", "PUT", "PATCH"],
        allow_headers=["Authorization", "Content-Type"],
    )
    install_error_handlers(app)
    app.include_router(health_router)
    app.include_router(sync_router)
    app.include_router(auth_router)
    app.include_router(profile_router)
    app.include_router(teacher_router)
    app.include_router(demo_router)
    app.include_router(ask_router)
    return app


app = create_app()
