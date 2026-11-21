"""Fails if the published OpenAPI document doesn't match the running API (SYN-4, row 18).

uv run --locked python -m server.openapi_check            check the committed document
uv run --locked python -m server.openapi_check --write    regenerate it after an API change
uv run --locked python -m server.openapi_check --url URL  also compare a deployed API
"""

from __future__ import annotations

import argparse
import json
import sys
import urllib.request
from pathlib import Path
from typing import Any

PUBLISHED_PATH = Path(__file__).resolve().parent / "openapi.json"

# CONTRACTS §6.1: every endpoint built so far must be documented.
REQUIRED_OPERATIONS = {
    "/health": "get",
    "/v1/sync": "post",
    "/v1/auth/token": "post",
    "/v1/teachers": "post",
    "/v1/teacher/profile": "get",
    "/v1/classes/{class_code}/teacher": "get",
    "/v1/teacher/classes": "get",
    "/v1/teacher/classes/{class_code}": "get",
    "/v1/teacher/classes/{class_code}/students/{profile_id}": "patch",
    "/v1/demo/status": "get",
    "/v1/demo/reset": "post",
    "/v1/ask": "post",
    "/v1/ask/status": "get",
    "/v1/admin/ask-switch": "put",
}


def render(document: dict[str, Any]) -> str:
    return json.dumps(document, indent=2, sort_keys=True, ensure_ascii=False) + "\n"


def running_document() -> dict[str, Any]:
    """The document the API serves, from an app with no database or keys."""
    from fastapi.testclient import TestClient

    from server.app.config import Settings
    from server.app.main import create_app

    with TestClient(create_app(Settings())) as client:
        response = client.get("/openapi.json")
        response.raise_for_status()
        return response.json()


def find_problems(published: Path, running: dict[str, Any]) -> list[str]:
    problems = []
    paths = running.get("paths", {})
    for path, method in REQUIRED_OPERATIONS.items():
        if method not in paths.get(path, {}):
            problems.append(f"the running API does not document {method.upper()} {path}")
    if not published.exists():
        problems.append(f"the published document is missing: {published}")
        return problems
    try:
        committed = json.loads(published.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        committed = None
    if committed != running:
        problems.append(
            f"the published document {published.name} does not match the running API;"
            " run `python -m server.openapi_check --write` and commit the result"
        )
    return problems


def fetch(url: str) -> dict[str, Any]:
    with urllib.request.urlopen(url.rstrip("/") + "/openapi.json", timeout=10) as response:
        return json.load(response)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="server.openapi_check")
    parser.add_argument("--published", type=Path, default=PUBLISHED_PATH)
    parser.add_argument("--write", action="store_true", help="regenerate the published document")
    parser.add_argument("--url", help="also require this deployed API to serve the same document")
    args = parser.parse_args(argv)

    running = running_document()
    if args.write:
        args.published.write_text(render(running), encoding="utf-8")
        print(f"wrote {args.published}")
        return 0
    problems = find_problems(args.published, running)
    if args.url:
        try:
            deployed = fetch(args.url)
        except OSError as exc:
            problems.append(f"could not read {args.url}/openapi.json: {type(exc).__name__}")
        else:
            if deployed != running:
                problems.append(f"the API at {args.url} serves a different document")
    for problem in problems:
        print(f"openapi-check: {problem}", file=sys.stderr)
    if not problems:
        print("openapi-check: the published document matches the running API")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
