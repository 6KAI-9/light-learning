"""Text extraction and the word-for-word match, on obviously fake documents."""

from pathlib import Path

import pytest

from tools.verify_quotes.extract import (
    UnreadableDocument,
    extract_text,
    is_pdf,
    quote_on_page,
)

FIXTURES = Path(__file__).parent / "fixtures"
HTML = "text/html; charset=utf-8"


@pytest.fixture
def page() -> str:
    return extract_text((FIXTURES / "fake_notice.html").read_bytes(), HTML)


def test_quote_split_by_inline_tags_and_line_breaks_matches(page: str) -> None:
    assert quote_on_page("Applicants must own at least three striped zebras.", page)


def test_character_references_are_decoded(page: str) -> None:
    assert quote_on_page("The award is ₹12,345 per imaginary year & nothing more.", page)


def test_hindi_quote_matches(page: str) -> None:
    assert quote_on_page("फर्जी ज़ेबरा छात्रवृत्ति केवल परीक्षण के लिए है।", page)


def test_whitespace_in_the_quote_is_normalised(page: str) -> None:
    assert quote_on_page("  Applicants must\town at\n least three  striped zebras. ", page)


@pytest.mark.parametrize(
    "changed",
    [
        "applicants must own at least three striped zebras.",  # case
        "Applicants must own at least three striped zebras!",  # punctuation changed
        "Applicants must own at least four striped zebras.",  # a word changed
        "Applicants must own at least three striped-zebras.",  # hyphen for a space
    ],
)
def test_anything_beyond_whitespace_is_a_mismatch(page: str, changed: str) -> None:
    assert not quote_on_page(changed, page)


@pytest.mark.parametrize(
    "hidden",
    [
        "Zebra script sentence must never match",
        "Zebra style sheet sentence must never match",
        "Zebra comment sentence must never match",
        "Zebra noscript sentence must never match",
        "FAKE NOTICE title text only",
    ],
)
def test_text_a_reader_cannot_see_does_not_count(page: str, hidden: str) -> None:
    assert not quote_on_page(hidden, page)


def test_block_elements_do_not_join_their_words(page: str) -> None:
    assert quote_on_page("First fake item Second fake item", page)
    assert not quote_on_page("itemSecond fake", page)
    assert quote_on_page("Zebra owners must apply online.", page)


def test_a_match_must_not_start_or_end_inside_a_word() -> None:
    text = "Nonzebra owners qualify fully here"
    assert not quote_on_page("zebra owners qualify", text)
    assert not quote_on_page("owners qualify full", text)
    assert quote_on_page("owners qualify fully", text)


def test_a_later_occurrence_on_word_boundaries_still_matches() -> None:
    assert quote_on_page("zebra owners qualify", "Nonzebra owners qualify, zebra owners qualify.")


def test_a_hindi_match_must_not_end_inside_a_word() -> None:
    assert not quote_on_page("ज़ेबरा छात्र", "ज़ेबरा छात्रवृत्ति")


def test_plain_text_is_read_as_is() -> None:
    assert extract_text(b"Fake plain zebra line", "text/plain") == "Fake plain zebra line"


def test_declared_charset_is_used() -> None:
    body = "Fake café zebra".encode("latin-1")
    assert "café" in extract_text(body, "text/plain; charset=latin-1")


def test_unknown_declared_charset_falls_back_to_utf8() -> None:
    assert extract_text(b"Fake zebra", "text/plain; charset=not-a-charset") == "Fake zebra"


def test_unsupported_document_type_is_reported() -> None:
    with pytest.raises(UnreadableDocument, match="image/png"):
        extract_text(b"\x89PNG", "image/png")


def fake_pdf(lines: list[str]) -> bytes:
    """A minimal one-page PDF holding the given lines of obviously fake text."""
    shown = " ".join(f"({line}) Tj T*" for line in lines)
    content = f"BT /F1 12 Tf 72 720 Td 14 TL {shown} ET".encode("ascii")
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R "
        b"/Resources << /Font << /F1 5 0 R >> >> >>",
        b"<< /Length %d >>\nstream\n%s\nendstream" % (len(content), content),
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    output = bytearray(b"%PDF-1.4\n")
    offsets = []
    for number, body in enumerate(objects, start=1):
        offsets.append(len(output))
        output += b"%d 0 obj\n%s\nendobj\n" % (number, body)
    table = len(output)
    output += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objects) + 1)
    for offset in offsets:
        output += b"%010d 00000 n \n" % offset
    output += b"trailer\n<< /Size %d /Root 1 0 R >>\n" % (len(objects) + 1)
    output += b"startxref\n%d\n%%%%EOF\n" % table
    return bytes(output)


@pytest.mark.parametrize("content_type", ["application/pdf", "application/octet-stream", ""])
def test_a_quote_across_pdf_lines_matches(content_type: str) -> None:
    body = fake_pdf(["Fake zebra applicants must", "own three striped zebras."])
    text = extract_text(body, content_type)
    assert quote_on_page("Fake zebra applicants must own three striped zebras.", text)
    assert not quote_on_page("Fake zebra applicants must own four striped zebras.", text)


@pytest.mark.parametrize(
    ("quote", "page"),
    [
        ("local zebra schools and more", "in local zebra school s and more"),
        ("Zebra-aided schools only", "Zebra - aided schools only"),
        ("Fake zebra rule", "Fa ke  zeb ra ru le"),
    ],
)
def test_ignoring_spacing_tolerates_stray_pdf_spaces(quote: str, page: str) -> None:
    assert quote_on_page(quote, page, ignore_spacing=True)
    assert not quote_on_page(quote, page)


@pytest.mark.parametrize(
    "changed",
    ["Local zebra schools", "local zebra schoolz", "local, zebra schools", "local zebra school."],
)
def test_ignoring_spacing_changes_nothing_but_spacing(changed: str) -> None:
    assert not quote_on_page(changed, "in local zebra schools here", ignore_spacing=True)


def test_ignoring_spacing_still_respects_word_boundaries() -> None:
    assert not quote_on_page("zebra owners", "Nonzebra owners", ignore_spacing=True)
    assert not quote_on_page("zebra owner", "zebra ownership", ignore_spacing=True)
    assert quote_on_page("zebra owners", "Non zebra owners here", ignore_spacing=True)
    assert quote_on_page("zebra owners", "Non-zebra owners, here", ignore_spacing=True)


def test_pdf_documents_are_recognised() -> None:
    assert is_pdf(b"%PDF-1.4 fake", "application/octet-stream")
    assert is_pdf(b"fake", "application/pdf; charset=ISO-8859-1")
    assert not is_pdf(b"<html>fake</html>", "text/html")


def test_a_pdf_with_no_text_layer_is_reported() -> None:
    with pytest.raises(UnreadableDocument, match="no readable text"):
        extract_text(fake_pdf([]), "application/pdf")


@pytest.mark.parametrize("content_type", ["application/pdf", "application/octet-stream"])
def test_a_damaged_pdf_is_reported_as_a_pdf(content_type: str) -> None:
    with pytest.raises(UnreadableDocument, match="PDF"):
        extract_text(b"%PDF-1.7 fake zebra bytes", content_type)


def test_a_page_with_no_readable_text_is_reported() -> None:
    with pytest.raises(UnreadableDocument, match="no readable text"):
        extract_text(b"<html><script>var a;</script></html>", HTML)
