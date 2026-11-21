"""Checks for the links and faq tabs (CONTRACTS §2.2.10, §2.2.11, ADR-0042)."""

import re
from urllib.parse import urlsplit

from tools.build_pack.check_opportunities import opportunity_ids
from tools.build_pack.report import Report
from tools.build_pack.rules import (
    check_allowed,
    check_date,
    check_id,
    check_unique,
    check_url,
    check_whole,
    require,
)
from tools.build_pack.schema import (
    FAQ_GROUPS,
    LINK_HOST_SUFFIXES,
    LINK_HOSTS_BY_ADR,
    LINK_SCOPES,
)
from tools.build_pack.sheets import Row, Sheets

FIXTURE_LINK_PREFIX = "https://fixture.invalid/"
ICON = re.compile(r"[a-z0-9-]+")
HAS_DIGIT = re.compile(r"\d")
SLOT = re.compile(r"\{[a-z_]+\}")


def is_official_link_host(url: str) -> bool:
    """HTTPS only, and a host equal to or ending in .gov.in, .nic.in, .ac.in or an ADR host."""
    try:
        parts = urlsplit(url.strip())
        host = (parts.hostname or "").lower().rstrip(".")
    except ValueError:
        return False
    if parts.scheme != "https" or not host:
        return False
    names = LINK_HOST_SUFFIXES + LINK_HOSTS_BY_ADR
    return any(host == name or host.endswith(f".{name}") for name in names)


def check_useful_links(sheets: Sheets, fixture: bool, report: Report) -> None:
    rows = sheets["links"]
    check_unique(report, rows, "link_id")
    for row in rows:
        require(
            report,
            row,
            "link_id",
            "name_en",
            "description_en",
            "url",
            "geographic_scope",
            "sort_order",
            "date_checked",
        )
        check_id(report, row, "link_id", "link_")
        check_allowed(report, row, "geographic_scope", LINK_SCOPES)
        check_whole(report, row, "sort_order")
        check_date(report, row, "date_checked")
        check_url(report, row, "url")
        if row["geographic_scope"] == "state":
            require(report, row, "state")
        if row["icon"] and not ICON.fullmatch(row["icon"]):
            report.fail(row, "icon", "use a Lucide icon name in lowercase, like landmark.")
        _check_host(row, fixture, report)


def _check_host(row: Row, fixture: bool, report: Report) -> None:
    url = row["url"]
    if not url or urlsplit(url).scheme not in ("http", "https"):
        return  # check_url already said so
    if not url.startswith("https://"):
        report.fail(row, "url", "a useful link must start with https://, never http://.")
    elif not (is_official_link_host(url) or (fixture and url.startswith(FIXTURE_LINK_PREFIX))):
        report.fail(
            row,
            "url",
            "a useful link must point to an official site: a host ending in .gov.in, .nic.in "
            "or .ac.in. Ask the lead to add any other host by decision record.",
        )


def check_faq(sheets: Sheets, report: Report) -> None:
    rows = sheets["faq"]
    check_unique(report, rows, "faq_id")
    known = opportunity_ids(sheets)
    for row in rows:
        require(report, row, "faq_id", "group", "sort_order", "question_en", "answer_en")
        check_id(report, row, "faq_id", "faq_")
        check_allowed(report, row, "group", FAQ_GROUPS)
        check_whole(report, row, "sort_order")
        if row["source_url"]:
            check_url(report, row, "source_url")
            require(report, row, "date_checked")
        check_date(report, row, "date_checked")
        if row["opportunity_id"] and row["opportunity_id"] not in known:
            report.fail(
                row,
                "opportunity_id",
                f'"{row["opportunity_id"]}" does not exist in the opportunities tab.',
            )
        _check_answer(row, report)


def _check_answer(row: Row, report: Report) -> None:
    for column in ("question_en", "answer_en"):
        if SLOT.search(row[column]):
            report.fail(row, column, "an FAQ sentence has no {slots}. Write the plain sentence.")
    if row["answer_en"] and not row["source_url"]:
        if HAS_DIGIT.search(row["answer_en"]):
            report.fail(
                row,
                "source_url",
                "this answer states a number, so it needs the official page it comes from.",
            )
        if row["opportunity_id"]:
            report.fail(
                row,
                "source_url",
                "this answer is about an opportunity, so it needs the official page it comes from.",
            )
