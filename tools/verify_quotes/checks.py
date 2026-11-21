"""Checks every source URL and quote pair in a sheet's rows (docs/CONTRACTS.md §2)."""

import hashlib
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from datetime import date

from tools.verify_quotes.extract import (
    UnreadableDocument,
    extract_text,
    is_pdf,
    quote_on_page,
)
from tools.verify_quotes.fetch import FetchError, Page
from tools.verify_quotes.hosts import is_official_url

MIN_QUOTE_WORDS = 3

Fetcher = Callable[[str], Page]
Row = Mapping[str, str | None]


@dataclass(frozen=True)
class Source:
    final_url: str = ""
    content_hash: str = ""
    text: str = ""
    error: str = ""
    ignore_spacing: bool = False


class SourceReader:
    """Fetches and reads each URL once, however many rows cite it."""

    def __init__(self, fetcher: Fetcher) -> None:
        self._fetcher = fetcher
        self._sources: dict[str, Source] = {}

    def read(self, url: str) -> Source:
        if url not in self._sources:
            self._sources[url] = self._load(url)
        return self._sources[url]

    def _load(self, url: str) -> Source:
        try:
            page = self._fetcher(url)
        except FetchError as error:
            return Source(error=f"could not fetch the source: {error}")
        digest = hashlib.sha256(page.body).hexdigest()
        try:
            text = extract_text(page.body, page.content_type)
        except UnreadableDocument as error:
            return Source(page.final_url, digest, error=f"could not read the source: {error}")
        return Source(
            page.final_url,
            digest,
            text,
            ignore_spacing=is_pdf(page.body, page.content_type),
        )


def _cell(row: Row, column: str) -> str:
    return (row.get(column) or "").strip()


def _pairs(row: Row) -> list[tuple[str, str]]:
    """The URL and quote columns this row must prove."""
    pairs = []
    if "source_url" in row and "source_quote" in row:
        pairs.append(("source_url", "source_quote"))
    if "benefit_source_url" in row and "benefit_quote" in row:
        no_benefit = _cell(row, "benefit_text").lower() == "none"
        blank = not _cell(row, "benefit_source_url") and not _cell(row, "benefit_quote")
        if not (no_benefit and blank):
            pairs.append(("benefit_source_url", "benefit_quote"))
    if "streams_source_url" in row and "streams_quote" in row:
        has_streams = bool(_cell(row, "streams"))
        has_pair = bool(_cell(row, "streams_source_url") or _cell(row, "streams_quote"))
        if has_streams or has_pair:
            pairs.append(("streams_source_url", "streams_quote"))
    if "source_url" in row and _cell(row, "official_text"):
        pairs.append(("source_url", "official_text"))
    return pairs


def _verdict(url: str, quote: str, url_column: str, quote_column: str, source: Source) -> str:
    """Why the pair fails, or an empty string if it passes."""
    if source.error:
        return source.error
    if not is_official_url(source.final_url):
        return f"final URL {source.final_url} is not on the official-host allowlist"
    if not quote_on_page(quote, source.text, ignore_spacing=source.ignore_spacing):
        return f"{quote_column} not found word for word on the page at {url_column}"
    return ""


def _match_mode(quote: str, source: Source, reason: str) -> str:
    """ "exact" if only whitespace was normalised, "spacing_insensitive" if a PDF needed more."""
    if reason:
        return ""
    if source.ignore_spacing and not quote_on_page(quote, source.text):
        return "spacing_insensitive"
    return "exact"


def _check_pair(
    row: Row, url_column: str, quote_column: str, reader: SourceReader
) -> tuple[str, Source]:
    url, quote = _cell(row, url_column), _cell(row, quote_column)
    if not url:
        return f"{url_column} is blank", Source()
    if not quote:
        return f"{quote_column} is blank", Source()
    if len(quote.split()) < MIN_QUOTE_WORDS:
        return f"{quote_column} is too short to prove anything", Source()
    if not is_official_url(url):
        return f"{url} is not on the official-host allowlist", Source()
    source = reader.read(url)
    return _verdict(url, quote, url_column, quote_column, source), source


def verify_rows(
    file: str,
    rows: Sequence[Row],
    fetcher: Fetcher | SourceReader,
    today: date,
) -> list[dict]:
    """One result per URL and quote pair. Line numbers count the CSV header as line 1."""
    reader = fetcher if isinstance(fetcher, SourceReader) else SourceReader(fetcher)
    results = []
    for line, row in enumerate(rows, start=2):
        if not any((value or "").strip() for value in row.values()):
            continue
        row_id = (next(iter(row.values()), "") or "").strip()
        for url_column, quote_column in _pairs(row):
            reason, source = _check_pair(row, url_column, quote_column, reader)
            results.append(
                {
                    "file": file,
                    "line": line,
                    "row_id": row_id,
                    "url_column": url_column,
                    "quote_column": quote_column,
                    "url": _cell(row, url_column),
                    "final_url": source.final_url,
                    "date_checked": today.isoformat(),
                    "content_hash": source.content_hash,
                    "match": _match_mode(_cell(row, quote_column), source, reason),
                    "result": "fail" if reason else "pass",
                    "reason": reason,
                }
            )
    return results
