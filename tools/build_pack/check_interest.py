"""Interest tags must name something an opportunity can match (CONTRACTS §2.2.7, ADR-0031)."""

from tools.build_pack.report import Report
from tools.build_pack.rules import split_list
from tools.build_pack.schema import TYPES
from tools.build_pack.sheets import Sheets


def check_interest_tags(sheets: Sheets, report: Report) -> None:
    """Each tag is a kind of opportunity (the type list) or a trade named on an opportunity.

    Every opportunity row counts, verified or not: leaving one out for missing initials must
    not break the build ("fewer rather than wrong"); only a word nobody uses fails.
    """
    trades = {tag for row in sheets["opportunities"] for tag in split_list(row["trade_tags"])}
    known = TYPES | trades
    for row in sheets["question_options"]:
        for tag in split_list(row["interest_tags"]):
            if tag not in known:
                report.fail(
                    row,
                    "interest_tags",
                    f'"{tag}" is not a kind of opportunity and no verified opportunity '
                    "lists it in trade_tags. Use a value of the type list, or a trade "
                    "name exactly as written in trade_tags.",
                )
