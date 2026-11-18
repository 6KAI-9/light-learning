"""The one error shape (CONTRACTS §6.2). Errors never echo submitted values."""

from __future__ import annotations

import logging
from collections.abc import Mapping, Sequence
from http import HTTPStatus
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger(__name__)

_CODE_FOR_STATUS = {
    401: "not_authenticated",
    403: "forbidden",
    404: "not_found",
    405: "not_found",
    413: "payload_too_large",
    422: "invalid_request",
    429: "rate_limited",
    503: "service_unavailable",
}

# In these error types the last location part is a key the client sent, so it is left out.
_LOCATION_ENDS_IN_CLIENT_KEY = {"extra_forbidden"}


class ApiError(Exception):
    """An expected failure, turned into the contract's error body."""

    def __init__(
        self,
        status_code: int,
        code: str,
        message: str,
        details: Sequence[Mapping[str, str]] | None = None,
        headers: Mapping[str, str] | None = None,
    ) -> None:
        super().__init__(code)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.details = details
        self.headers = headers


def error_response(
    status_code: int,
    code: str,
    message: str,
    details: Sequence[Mapping[str, str]] | None = None,
    headers: Mapping[str, str] | None = None,
) -> JSONResponse:
    error: dict[str, Any] = {"code": code, "message": message}
    if details:
        error["details"] = [dict(detail) for detail in details]
    return JSONResponse({"error": error}, status_code=status_code, headers=headers)


def validation_details(errors: Sequence[Mapping[str, Any]]) -> list[dict[str, str]]:
    """Name the field and the kind of problem, using nothing the client typed."""
    details = []
    for error in errors:
        location = [str(part) for part in error.get("loc", ())]
        if location and location[0] in {"body", "query", "path", "header", "cookie"}:
            location = location[1:]
        issue = str(error.get("type", "invalid"))
        if issue in _LOCATION_ENDS_IN_CLIENT_KEY and location:
            location = location[:-1]
        details.append({"field": ".".join(location), "issue": issue})
    return details


async def _on_api_error(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, ApiError)
    return error_response(exc.status_code, exc.code, exc.message, exc.details, exc.headers)


async def _on_validation_error(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, RequestValidationError)
    details = validation_details(exc.errors())
    return error_response(422, "invalid_request", "The request is not valid.", details)


async def _on_http_error(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, StarletteHTTPException)
    code = _CODE_FOR_STATUS.get(exc.status_code, "internal_error")
    message = HTTPStatus(exc.status_code).phrase
    return error_response(exc.status_code, code, message, headers=exc.headers)


async def _on_unexpected_error(request: Request, exc: Exception) -> JSONResponse:
    # Only the exception type: its text or traceback could quote a request body.
    logger.error("unexpected %s on %s %s", type(exc).__name__, request.method, request.url.path)
    return error_response(500, "internal_error", "Something went wrong.")


def install_error_handlers(app: FastAPI) -> None:
    app.add_exception_handler(ApiError, _on_api_error)
    app.add_exception_handler(RequestValidationError, _on_validation_error)
    app.add_exception_handler(StarletteHTTPException, _on_http_error)
    app.add_exception_handler(Exception, _on_unexpected_error)
