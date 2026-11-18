"""Checks for the opportunities tab and the tabs hanging off it (CONTRACTS §2.2.1, §2.2.3–6)."""

from collections import defaultdict

from tools.build_pack.report import Report
from tools.build_pack.rules import (
    check_allowed,
    check_date,
    check_evidence,
    check_id,
    check_known,
    check_list,
    check_unique,
    check_url,
    check_whole,
    require,
)
from tools.build_pack.schema import (
    DEMO_DATE,
    REVEALS_SENSITIVE,
    SCOPES,
    STAGES,
    STEP_PHASES,
    TIMING_KINDS,
    TYPES,
    WHERE_TYPES,
    YES_NO,
)
from tools.build_pack.sheets import Row, Sheets
from tools.verify_quotes.hosts import is_official_url

OPPORTUNITIES = "the opportunities tab"
FIXTURE_LINK_PREFIX = "https://fixture.invalid/"


def opportunity_ids(sheets: Sheets) -> set[str]:
    return {row["opportunity_id"] for row in sheets["opportunities"] if row["opportunity_id"]}


def check_opportunities(sheets: Sheets, district: str, report: Report) -> None:
    rows = sheets["opportunities"]
    check_unique(report, rows, "opportunity_id")
    for row in rows:
        require(
            report,
            row,
            "opportunity_id",
            "name_en",
            "type",
            "provider",
            "geographic_scope",
            "needs_relocation",
            "stages",
            "benefit_text",
            "official_url",
        )
        check_evidence(report, row)
        check_id(report, row, "opportunity_id", "opp_")
        check_allowed(report, row, "type", TYPES)
        check_allowed(report, row, "geographic_scope", SCOPES)
        check_allowed(report, row, "needs_relocation", YES_NO)
        check_allowed(report, row, "where_type", WHERE_TYPES)
        check_list(report, row, "stages", STAGES)
        check_url(report, row, "official_url")
        _check_scope(row, district, report)
        if row["name_official"]:
            require(report, row, "name_official_language")
        if row["benefit_text"] and row["benefit_text"] != "none":
            require(report, row, "benefit_source_url", "benefit_quote")
            check_url(report, row, "benefit_source_url")


def _check_scope(row: Row, district: str, report: Report) -> None:
    scope = row["geographic_scope"]
    if scope == "state":
        require(report, row, "state")
    if scope != "district":
        return
    require(report, row, "district")
    if row["district"] and row["district"] != district:
        report.fail(
            row,
            "district",
            f'this pack is for "{district}", but this row says "{row["district"]}". '
            "Build each district from its own sheet.",
        )


def check_documents(sheets: Sheets, report: Report) -> None:
    known = opportunity_ids(sheets)
    seen_pairs: set[tuple[str, str]] = set()
    first_seen: dict[str, Row] = {}
    for row in sheets["documents"]:
        require(
            report,
            row,
            "document_id",
            "opportunity_id",
            "name_en",
            "where_to_get_en",
            "required",
            "reveals_sensitive",
        )
        check_evidence(report, row)
        check_id(report, row, "document_id", "doc_")
        check_known(report, row, "opportunity_id", known, OPPORTUNITIES)
        check_allowed(report, row, "required", YES_NO)
        check_allowed(report, row, "reveals_sensitive", REVEALS_SENSITIVE)
        pair = (row["document_id"], row["opportunity_id"])
        if pair in seen_pairs:
            report.fail(row, "document_id", "this document is listed twice for one opportunity.")
        seen_pairs.add(pair)
        first = first_seen.setdefault(row["document_id"], row)
        for column in ("name_en", "where_to_get_en"):
            if row[column] != first[column]:
                report.fail(
                    row,
                    column,
                    f"this document says something else on row {first.number}. "
                    "A document keeps the same wording everywhere.",
                )


def check_steps(sheets: Sheets, report: Report) -> None:
    known = opportunity_ids(sheets)
    rows = sheets["pathway_steps"]
    check_unique(report, rows, "step_id")
    orders: set[tuple[str, str]] = set()
    for row in rows:
        require(report, row, "step_id", "opportunity_id", "step_order", "step_phase", "text_en")
        check_evidence(report, row)
        check_id(report, row, "step_id", "step_")
        check_known(report, row, "opportunity_id", known, OPPORTUNITIES)
        check_allowed(report, row, "step_phase", STEP_PHASES)
        check_whole(report, row, "step_order")
        order = (row["opportunity_id"], row["step_order"])
        if row["step_order"] and order in orders:
            report.fail(row, "step_order", "two steps of this opportunity share this number.")
        orders.add(order)


def check_timing(sheets: Sheets, report: Report) -> None:
    known = opportunity_ids(sheets)
    rows = sheets["timing"]
    check_unique(report, rows, "timing_id")
    by_opportunity: dict[str, list[Row]] = defaultdict(list)
    for row in rows:
        require(report, row, "timing_id", "opportunity_id", "timing_kind")
        check_evidence(report, row)
        check_id(report, row, "timing_id", "tim_")
        check_known(report, row, "opportunity_id", known, OPPORTUNITIES)
        check_allowed(report, row, "timing_kind", TIMING_KINDS)
        _check_timing_dates(row, report)
        by_opportunity[row["opportunity_id"]].append(row)
    for group in by_opportunity.values():
        _check_timing_mix(group, report)


def _check_timing_dates(row: Row, report: Report) -> None:
    kind = row["timing_kind"]
    opens, closes = check_date(report, row, "opens_on"), check_date(report, row, "closes_on")
    if kind in ("rolling", "listed_open"):
        for column in ("opens_on", "closes_on"):
            if row[column]:
                report.fail(row, column, f"a {kind} row has no dates. Leave this cell empty.")
        return
    if kind == "announced_window" and not row["opens_on"] and not row["closes_on"]:
        report.fail(row, "opens_on", "an announced window needs an opening or a closing date.")
    if kind == "last_cycle":
        if not row["opens_on"]:
            report.fail(row, "opens_on", "a last-cycle row needs the date it opened.")
        for column, value in (("opens_on", opens), ("closes_on", closes)):
            if value and value >= DEMO_DATE:
                report.fail(
                    row,
                    column,
                    f"a last-cycle date must be before {DEMO_DATE.isoformat()}. "
                    "Never enter this year's date as last cycle's.",
                )
    if opens and closes and opens > closes:
        report.fail(row, "closes_on", "this closing date is before the opening date.")


def _check_timing_mix(rows: list[Row], report: Report) -> None:
    kinds = [row["timing_kind"] for row in rows]
    for row in rows:
        kind = row["timing_kind"]
        others = list(kinds)
        others.remove(kind)
        if kind == "rolling" and others:
            report.fail(
                row, "timing_kind", "a rolling opportunity can't have any other timing row."
            )
        if kind == "listed_open" and any(other != "last_cycle" for other in others):
            report.fail(
                row, "timing_kind", "a listed_open row can only sit beside last_cycle rows."
            )


def check_links(sheets: Sheets, fixture: bool, report: Report) -> None:
    known = opportunity_ids(sheets)
    step_owner = {row["step_id"]: row["opportunity_id"] for row in sheets["pathway_steps"]}
    rows = sheets["learning_links"]
    check_unique(report, rows, "link_id")
    for row in rows:
        require(
            report,
            row,
            "link_id",
            "opportunity_id",
            "step_id",
            "title_en",
            "url",
            "provider",
        )
        check_evidence(report, row)
        check_id(report, row, "link_id", "link_")
        check_known(report, row, "opportunity_id", known, OPPORTUNITIES)
        check_known(report, row, "step_id", step_owner, "the pathway_steps tab")
        check_url(report, row, "url")
        if row["step_id"] in step_owner and step_owner[row["step_id"]] != row["opportunity_id"]:
            report.fail(row, "step_id", "this step belongs to a different opportunity.")
        official = (
            row["url"].startswith(FIXTURE_LINK_PREFIX) if fixture else is_official_url(row["url"])
        )
        if row["url"] and not official:
            report.fail(
                row,
                "url",
                "learning links must point to an official source (DIKSHA, SWAYAM, "
                "Skill India Digital Hub and the other approved sites).",
            )
