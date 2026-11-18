"""Fetches a source document over HTTP, following only redirects to allowed hosts."""

import http.client
import time
import urllib.error
import urllib.request
from collections.abc import Callable
from dataclasses import dataclass
from urllib.parse import quote, urlsplit, urlunsplit

from tools.verify_quotes.hosts import is_official_url

MAX_BYTES = 30 * 1024 * 1024
HEADERS = {
    "User-Agent": "Mozilla/5.0 (compatible; official-source-quote-check/1.0)",
    "Accept": "text/html,application/pdf,text/plain;q=0.9,*/*;q=0.5",
    "Accept-Language": "en",
    "Accept-Encoding": "identity",
}


class FetchError(Exception):
    """The document could not be fetched."""


@dataclass(frozen=True)
class Page:
    final_url: str
    content_type: str
    body: bytes


def _encoded(url: str) -> str:
    parts = urlsplit(url.strip())
    path = quote(parts.path, safe="/%:@!$&'()*+,;=-._~")
    query = quote(parts.query, safe="/%:@!$&'()*+,;=?-._~")
    return urlunsplit((parts.scheme, parts.netloc, path, query, ""))


def _opener(allowed: Callable[[str], bool]) -> urllib.request.OpenerDirector:
    class AllowedRedirects(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, req, fp, code, msg, headers, newurl):  # noqa: ANN001, ANN201
            if not allowed(newurl):
                raise FetchError(f"redirected to {newurl}, which is not an allowed host")
            return super().redirect_request(req, fp, code, msg, headers, _encoded(newurl))

    return urllib.request.build_opener(AllowedRedirects)


def fetch_page(
    url: str,
    *,
    allowed: Callable[[str], bool] = is_official_url,
    timeout: float = 45,
    attempts: int = 3,
    max_bytes: int = MAX_BYTES,
) -> Page:
    """Fetch a URL. Server errors and dropped connections are retried; anything else is final."""
    opener = _opener(allowed)
    problem = "no attempt was made"
    for attempt in range(attempts):
        if attempt:
            time.sleep(attempt)
        try:
            request = urllib.request.Request(_encoded(url), headers=HEADERS)
            with opener.open(request, timeout=timeout) as response:
                body = response.read(max_bytes + 1)
                if len(body) > max_bytes:
                    raise FetchError(f"the document is larger than {max_bytes} bytes")
                return Page(
                    final_url=response.geturl(),
                    content_type=response.headers.get("Content-Type", ""),
                    body=body,
                )
        except urllib.error.HTTPError as error:
            problem = f"HTTP {error.code}"
            if error.code < 500:
                break
        except (OSError, http.client.HTTPException) as error:
            problem = f"{type(error).__name__}: {error}"
        except ValueError as error:
            problem = f"invalid URL: {error}"
            break
    raise FetchError(problem)
