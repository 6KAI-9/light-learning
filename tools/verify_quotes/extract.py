"""Readable text from a fetched document, and the word-for-word quote match."""

import re
import unicodedata
from html.parser import HTMLParser
from io import BytesIO

from pypdf import PdfReader

HIDDEN_TAGS = {"script", "style", "noscript", "template", "title"}
BLOCK_TAGS = {
    "address", "article", "aside", "blockquote", "br", "caption", "center", "dd", "div", "dl",
    "dt", "fieldset", "figcaption", "figure", "footer", "form", "h1", "h2", "h3", "h4", "h5",
    "h6", "header", "hr", "li", "main", "nav", "ol", "option", "p", "pre", "section", "select",
    "table", "tbody", "td", "tfoot", "th", "thead", "tr", "ul",
}  # fmt: skip
META_CHARSET = re.compile(rb"""charset=["']?([A-Za-z0-9_.:-]+)""")


class UnreadableDocument(Exception):
    """The document holds no text this tool can check a quote against."""


class _VisibleText(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self.hidden_depth = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag in HIDDEN_TAGS:
            self.hidden_depth += 1
        elif tag in BLOCK_TAGS:
            self.parts.append(" ")

    def handle_endtag(self, tag: str) -> None:
        if tag in HIDDEN_TAGS:
            self.hidden_depth = max(0, self.hidden_depth - 1)
        elif tag in BLOCK_TAGS:
            self.parts.append(" ")

    def handle_data(self, data: str) -> None:
        if not self.hidden_depth:
            self.parts.append(data)


def normalise(text: str) -> str:
    """Collapse every run of whitespace to one space. Nothing else is changed."""
    return " ".join(text.split())


def _decode(body: bytes, content_type: str) -> str:
    declared = re.search(r"charset=[\"']?([A-Za-z0-9_.:-]+)", content_type, re.IGNORECASE)
    meta = META_CHARSET.search(body[:2048])
    candidates = [
        declared.group(1) if declared else None,
        meta.group(1).decode("ascii", "ignore") if meta else None,
        "utf-8",
    ]
    for encoding in candidates:
        if encoding:
            try:
                return body.decode(encoding)
            except (LookupError, UnicodeDecodeError):
                continue
    return body.decode("cp1252", "replace")


def _html_text(body: bytes, content_type: str) -> str:
    parser = _VisibleText()
    parser.feed(_decode(body, content_type))
    parser.close()
    return "".join(parser.parts)


def _pdf_text(body: bytes) -> str:
    try:
        reader = PdfReader(BytesIO(body))
        return "\n".join(page.extract_text() or "" for page in reader.pages)
    except Exception as error:  # pypdf raises many types on damaged or encrypted files
        raise UnreadableDocument(f"the PDF could not be read: {error}") from error


def _media_type(content_type: str) -> str:
    return content_type.split(";")[0].strip().lower()


def is_pdf(body: bytes, content_type: str) -> bool:
    return body.lstrip().startswith(b"%PDF-") or _media_type(content_type) == "application/pdf"


def extract_text(body: bytes, content_type: str) -> str:
    """Return the document's readable text, or raise UnreadableDocument saying why."""
    media_type = _media_type(content_type)
    if is_pdf(body, content_type):
        text = _pdf_text(body)
    elif media_type in ("text/html", "application/xhtml+xml"):
        text = _html_text(body, content_type)
    elif media_type == "text/plain":
        text = _decode(body, content_type)
    elif not media_type and body.lstrip()[:1] == b"<":
        text = _html_text(body, content_type)
    else:
        raise UnreadableDocument(f"unsupported document type {media_type or 'unknown'}")
    if not normalise(text):
        raise UnreadableDocument("the document has no readable text")
    return text


def _is_word_character(character: str) -> bool:
    return unicodedata.category(character)[0] in "LMN"


def _clean_edge(outside: str, inside: str) -> bool:
    """A match edge is clean unless it would cut through a word."""
    return not outside or not _is_word_character(outside) or not _is_word_character(inside)


def _match_ignoring_spacing(quote: str, page_text: str) -> bool:
    wanted = "".join(quote.split())
    if not wanted:
        return False
    characters: list[str] = []
    spaced: list[bool] = []  # whether whitespace came before each kept character
    pending = False
    for character in page_text:
        if character.isspace():
            pending = True
        else:
            characters.append(character)
            spaced.append(pending)
            pending = False
    page = "".join(characters)
    start = page.find(wanted)
    while start != -1:
        end = start + len(wanted)
        before = "" if start == 0 or spaced[start] else page[start - 1]
        after = "" if end == len(page) or spaced[end] else page[end]
        if _clean_edge(before, wanted[0]) and _clean_edge(after, wanted[-1]):
            return True
        start = page.find(wanted, start + 1)
    return False


def quote_on_page(quote: str, page_text: str, *, ignore_spacing: bool = False) -> bool:
    """True if the quote is on the page word for word, starting and ending on word boundaries.

    Only whitespace is ever normalised. With ignore_spacing, used for PDFs because they do not
    record spaces reliably, whitespace is left out of the comparison altogether.
    """
    if ignore_spacing:
        return _match_ignoring_spacing(quote, page_text)
    wanted = normalise(quote)
    page = normalise(page_text)
    if not wanted:
        return False
    start = page.find(wanted)
    while start != -1:
        end = start + len(wanted)
        before = page[start - 1] if start else ""
        after = page[end] if end < len(page) else ""
        if _clean_edge(before, wanted[0]) and _clean_edge(after, wanted[-1]):
            return True
        start = page.find(wanted, start + 1)
    return False
