"""Row checks and the command line, with a fake fetcher. No test here touches the network."""

import csv
import hashlib
import json
from datetime import date
from pathlib import Path

import pytest

from tools.verify_quotes.__main__ import main
from tools.verify_quotes.checks import verify_rows
from tools.verify_quotes.fetch import FetchError, Page
from tools.verify_quotes.test_extract import fake_pdf

FIXTURES = Path(__file__).parent / "fixtures"
TODAY = date(2030, 1, 2)
URL = "https://scholarships.gov.in/fake-notice"
GOOD_QUOTE = "Applicants must own at least three striped zebras."
BODY = (FIXTURES / "fake_notice.html").read_bytes()


class FakeFetcher:
    def __init__(self, pages: dict[str, Page | Exception] | None = None) -> None:
        self.pages = pages if pages is not None else {URL: page(URL)}
        self.calls: list[str] = []

    def __call__(self, url: str) -> Page:
        self.calls.append(url)
        result = self.pages.get(url, FetchError("HTTP 404"))
        if isinstance(result, Exception):
            raise result
        return result


def page(final_url: str, body: bytes = BODY, content_type: str = "text/html") -> Page:
    return Page(final_url=final_url, content_type=content_type, body=body)


def check(row: dict[str, str], fetcher: FakeFetcher | None = None) -> list[dict]:
    return verify_rows("fake.csv", [row], fetcher or FakeFetcher(), TODAY)


def evidence(**extra: str) -> dict[str, str]:
    return {"condition_id": "cond_fake", "source_url": URL, "source_quote": GOOD_QUOTE, **extra}


def test_a_true_quote_passes_and_is_fully_recorded() -> None:
    [result] = check(evidence())
    assert result == {
        "file": "fake.csv",
        "line": 2,
        "row_id": "cond_fake",
        "url_column": "source_url",
        "quote_column": "source_quote",
        "url": URL,
        "final_url": URL,
        "date_checked": "2030-01-02",
        "content_hash": hashlib.sha256(BODY).hexdigest(),
        "match": "exact",
        "result": "pass",
        "reason": "",
    }


def test_a_changed_quote_fails() -> None:
    [result] = check(evidence(source_quote="Applicants must own at least four striped zebras."))
    assert result["result"] == "fail"
    assert "not found word for word" in result["reason"]
    assert result["content_hash"] == hashlib.sha256(BODY).hexdigest()


def test_an_unofficial_host_fails_without_being_fetched() -> None:
    fetcher = FakeFetcher()
    [result] = check(evidence(source_url="https://example.com/fake"), fetcher)
    assert result["result"] == "fail"
    assert "allowlist" in result["reason"]
    assert fetcher.calls == []


def test_a_redirect_to_an_unofficial_host_fails_even_if_the_quote_is_there() -> None:
    fetcher = FakeFetcher({URL: page("https://example.com/moved")})
    [result] = check(evidence(), fetcher)
    assert result["result"] == "fail"
    assert result["final_url"] == "https://example.com/moved"
    assert "allowlist" in result["reason"]


def test_stray_spaces_are_forgiven_in_a_pdf_source_only() -> None:
    row = evidence(source_quote="Fake zebra schools must apply now.")
    pdf = fake_pdf(["Fake zebra school s must", "apply now."])
    [from_pdf] = check(row, FakeFetcher({URL: page(URL, pdf, "application/pdf")}))
    assert from_pdf["result"] == "pass"
    html = b"<p>Fake zebra school s must apply now.</p>"
    [from_html] = check(row, FakeFetcher({URL: page(URL, html)}))
    assert from_html["result"] == "fail"


def test_pdf_match_that_needed_spacing_forgiveness_is_marked_for_an_eye_check() -> None:
    """ADR-0025: Rishi and Isha check these by eye."""
    row = evidence(source_quote="Fake zebra schools must apply now.")
    pdf = fake_pdf(["Fake zebra school s must", "apply now."])
    [loose] = check(row, FakeFetcher({URL: page(URL, pdf, "application/pdf")}))
    assert loose["match"] == "spacing_insensitive"
    clean = fake_pdf(["Fake zebra schools must", "apply now."])
    [exact] = check(row, FakeFetcher({URL: page(URL, clean, "application/pdf")}))
    assert exact["match"] == "exact"


def test_a_failed_row_has_no_match_mode() -> None:
    [result] = check(evidence(source_quote="Nothing like this is on the page at all."))
    assert result["match"] == ""


def test_a_fetch_failure_fails_the_row_with_its_reason() -> None:
    [result] = check(evidence(), FakeFetcher({}))
    assert result["result"] == "fail"
    assert "HTTP 404" in result["reason"]


def test_an_unreadable_document_fails_the_row() -> None:
    fetcher = FakeFetcher({URL: page(URL, b"\x89PNG", "image/png")})
    [result] = check(evidence(), fetcher)
    assert result["result"] == "fail"
    assert "image/png" in result["reason"]


@pytest.mark.parametrize(
    ("change", "reason"),
    [
        ({"source_url": ""}, "source_url is blank"),
        ({"source_quote": "  "}, "source_quote is blank"),
        ({"source_quote": "Zebra count"}, "too short"),
    ],
)
def test_blank_or_trivial_evidence_fails(change: dict[str, str], reason: str) -> None:
    [result] = check(evidence(**change))
    assert result["result"] == "fail"
    assert reason in result["reason"]


def test_the_benefit_pair_is_checked_too() -> None:
    row = evidence(
        benefit_text="Fake award",
        benefit_source_url=URL,
        benefit_quote="The award is ₹99 per imaginary year & nothing more.",
    )
    results = check(row)
    assert [(r["quote_column"], r["result"]) for r in results] == [
        ("source_quote", "pass"),
        ("benefit_quote", "fail"),
    ]


def test_a_blank_benefit_pair_fails_when_there_is_a_benefit() -> None:
    row = evidence(benefit_text="Fake award", benefit_source_url="", benefit_quote="")
    assert [r["result"] for r in check(row)] == ["pass", "fail"]


def test_a_benefit_of_none_needs_no_benefit_pair() -> None:
    row = evidence(benefit_text="none", benefit_source_url="", benefit_quote="")
    assert [r["quote_column"] for r in check(row)] == ["source_quote"]


def test_the_streams_pair_is_checked_like_the_benefit_pair() -> None:
    row = evidence(
        streams="science",
        streams_source_url=URL,
        streams_quote="Applicants must own at least three striped zebras.",
    )
    assert [(r["quote_column"], r["result"]) for r in check(row)] == [
        ("source_quote", "pass"),
        ("streams_quote", "pass"),
    ]
    row = evidence(
        streams="science",
        streams_source_url=URL,
        streams_quote="Only students of the imaginary stream may apply here.",
    )
    assert [(r["quote_column"], r["result"]) for r in check(row)] == [
        ("source_quote", "pass"),
        ("streams_quote", "fail"),
    ]


def test_streams_with_no_streams_pair_fails() -> None:
    row = evidence(streams="science|technical", streams_source_url="", streams_quote="")
    results = check(row)
    assert [(r["quote_column"], r["result"]) for r in results] == [
        ("source_quote", "pass"),
        ("streams_quote", "fail"),
    ]
    assert "streams_source_url is blank" in results[1]["reason"]


def test_blank_streams_need_no_streams_pair() -> None:
    row = evidence(streams="", streams_source_url="", streams_quote="")
    assert [r["quote_column"] for r in check(row)] == ["source_quote"]


def test_a_stray_streams_quote_with_no_streams_is_still_checked() -> None:
    row = evidence(streams="", streams_source_url=URL, streams_quote="A made up sentence of words.")
    assert [(r["quote_column"], r["result"]) for r in check(row)] == [
        ("source_quote", "pass"),
        ("streams_quote", "fail"),
    ]


def test_a_streams_only_patch_file_is_checked_without_source_columns() -> None:
    row = {
        "opportunity_id": "opp_fake",
        "streams": "science",
        "streams_source_url": URL,
        "streams_quote": GOOD_QUOTE,
    }
    assert [(r["quote_column"], r["result"]) for r in check(row)] == [("streams_quote", "pass")]


def test_official_text_is_checked_against_the_source_url() -> None:
    row = evidence(official_text="Fake Zebra Scholarship Applicants must own at least three")
    assert [(r["quote_column"], r["result"]) for r in check(row)] == [
        ("source_quote", "pass"),
        ("official_text", "pass"),
    ]
    row = evidence(official_text="Text that the fake page never says at all")
    assert [r["result"] for r in check(row)] == ["pass", "fail"]


def test_a_url_is_fetched_only_once_per_run() -> None:
    fetcher = FakeFetcher()
    results = verify_rows("fake.csv", [evidence(), evidence()], fetcher, TODAY)
    assert [r["line"] for r in results] == [2, 3]
    assert fetcher.calls == [URL]


def test_entirely_blank_rows_are_ignored() -> None:
    rows = [{"condition_id": "", "source_url": "", "source_quote": ""}]
    assert verify_rows("fake.csv", rows, FakeFetcher(), TODAY) == []


def write_csv(path: Path, rows: list[dict[str, str]]) -> Path:
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    return path


def run(tmp_path: Path, *sheets: Path, fetcher: FakeFetcher | None = None) -> tuple[int, dict]:
    output = tmp_path / "out" / "verification.json"
    code = main(
        [*map(str, sheets), "--output", str(output)],
        fetcher=fetcher or FakeFetcher(),
        today=TODAY,
    )
    return code, json.loads(output.read_text(encoding="utf-8"))


def test_cli_exits_zero_and_writes_the_report_when_all_pass(tmp_path: Path) -> None:
    code, report = run(tmp_path, write_csv(tmp_path / "conditions.csv", [evidence()]))
    assert code == 0
    assert report["date_checked"] == "2030-01-02"
    assert (report["passed"], report["failed"]) == (1, 0)
    assert report["checks"][0]["file"].endswith("conditions.csv")


def test_cli_exits_non_zero_on_any_failure(tmp_path: Path) -> None:
    rows = [evidence(), evidence(source_quote="Words that the fake page never says.")]
    code, report = run(tmp_path, write_csv(tmp_path / "conditions.csv", rows))
    assert code == 1
    assert (report["passed"], report["failed"]) == (1, 1)


def test_cli_reads_several_files(tmp_path: Path) -> None:
    first = write_csv(tmp_path / "a.csv", [evidence()])
    second = write_csv(tmp_path / "b.csv", [evidence()])
    code, report = run(tmp_path, first, second)
    assert code == 0
    assert report["passed"] == 2


def test_cli_fails_when_a_file_has_nothing_to_check(tmp_path: Path) -> None:
    sheet = write_csv(tmp_path / "questions.csv", [{"question_id": "q_fake"}])
    code, report = run(tmp_path, sheet)
    assert code == 1
    assert report["failed"] == 1
    assert "nothing to check" in report["checks"][0]["reason"]


def test_cli_fails_when_a_file_is_missing(tmp_path: Path) -> None:
    code, report = run(tmp_path, tmp_path / "absent.csv")
    assert code == 1
    assert "cannot read" in report["checks"][0]["reason"]
