"""The real fetcher against a throwaway server on this machine. Nothing leaves the loopback."""

import threading
from collections.abc import Iterator
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import pytest

from tools.verify_quotes.fetch import FetchError, fetch_page


class FakeSite(BaseHTTPRequestHandler):
    def do_GET(self) -> None:  # noqa: N802 (the name http.server requires)
        if self.path == "/page":
            self._send(200, b"Fake zebra page")
        elif self.path == "/moved":
            self._redirect("/page")
        elif self.path == "/away":
            self._redirect("http://blocked.invalid/page")
        elif self.path == "/with%20space.txt":
            self._send(200, b"Fake spaced zebra page")
        elif self.path == "/huge":
            self._send(200, b"z" * 2048)
        else:
            self._send(404, b"Fake not found")

    def _send(self, status: int, body: bytes) -> None:
        self.send_response(status)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _redirect(self, location: str) -> None:
        self.send_response(302)
        self.send_header("Location", location)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def log_message(self, *args: object) -> None:
        return


@pytest.fixture
def site() -> Iterator[str]:
    server = ThreadingHTTPServer(("127.0.0.1", 0), FakeSite)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    yield f"http://127.0.0.1:{server.server_address[1]}"
    server.shutdown()
    server.server_close()
    thread.join()


def local_only(url: str) -> bool:
    return url.startswith("http://127.0.0.1:")


def test_a_page_is_returned_with_its_type(site: str) -> None:
    page = fetch_page(f"{site}/page", allowed=local_only)
    assert page.body == b"Fake zebra page"
    assert page.final_url == f"{site}/page"
    assert page.content_type.startswith("text/plain")


def test_a_redirect_reports_the_final_url(site: str) -> None:
    assert fetch_page(f"{site}/moved", allowed=local_only).final_url == f"{site}/page"


def test_a_redirect_to_a_disallowed_host_is_not_followed(site: str) -> None:
    with pytest.raises(FetchError, match="blocked.invalid"):
        fetch_page(f"{site}/away", allowed=local_only)


def test_a_url_with_a_space_is_encoded(site: str) -> None:
    assert fetch_page(f"{site}/with space.txt", allowed=local_only).body.startswith(b"Fake spaced")


def test_an_http_error_is_reported(site: str) -> None:
    with pytest.raises(FetchError, match="404"):
        fetch_page(f"{site}/missing", allowed=local_only)


def test_an_oversized_document_is_refused(site: str) -> None:
    with pytest.raises(FetchError, match="larger than"):
        fetch_page(f"{site}/huge", allowed=local_only, max_bytes=1024)


def test_a_connection_failure_is_reported() -> None:
    with pytest.raises(FetchError):
        fetch_page("http://127.0.0.1:9/page", allowed=local_only, attempts=1, timeout=1)
