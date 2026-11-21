"""Checks for the DISC columns of the opportunities tab: streams and PwD (CONTRACTS §2.2.1)."""

from collections import defaultdict

from tools.build_pack.check_questions import Fields
from tools.build_pack.report import Report
from tools.build_pack.rules import check_allowed, check_list, check_url, require
from tools.build_pack.schema import STREAMS, YES_NO
from tools.build_pack.sheets import Sheets


def check_discovery(sheets: Sheets, fields: Fields, report: Report) -> None:
    """Streams need their own quote. A PwD opportunity must test a disability field."""
    disability_fields = {f for f, kind in fields.classes.items() if kind == "disability"}
    tested: dict[str, set[str]] = defaultdict(set)
    for condition in sheets["conditions"]:
        tested[condition["opportunity_id"]].add(condition["field_id"])
    for row in sheets["opportunities"]:
        check_list(report, row, "streams", STREAMS)
        if row["streams"]:
            require(report, row, "streams_source_url", "streams_quote")
            check_url(report, row, "streams_source_url")
        check_allowed(report, row, "pwd_relevant", YES_NO)
        if row["pwd_relevant"] == "yes" and not tested[row["opportunity_id"]] & disability_fields:
            report.fail(
                row,
                "pwd_relevant",
                "this opportunity is marked for students with disabilities, but none of its "
                "conditions tests a disability question. Add the condition from the official "
                "text, or change this to no.",
            )
