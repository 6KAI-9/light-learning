"""Checks and records for the hand-worked test personas (CONTRACTS §2.2.8, DAT-5)."""

from collections import defaultdict

from tools.build_pack.check_opportunities import OPPORTUNITIES, opportunity_ids
from tools.build_pack.check_questions import Fields, check_range_cells
from tools.build_pack.report import Report
from tools.build_pack.rules import (
    MONTH,
    NUMBER,
    check_allowed,
    check_id,
    check_known,
    check_number,
    check_unique,
    require,
    split_list,
    to_number,
)
from tools.build_pack.schema import (
    ANSWER_STATES,
    EXPECTED_STATUSES,
    EXPECTED_TIMING,
    YES_NO,
)
from tools.build_pack.sheets import Row, Sheets

PERSONAS = "the personas tab"
TRUE_FALSE = {"true", "false"}


def check_personas(sheets: Sheets, fields: Fields, report: Report) -> None:
    rows = sheets["personas"]
    known = {row["persona_id"] for row in rows}
    check_unique(report, rows, "persona_id")
    for row in rows:
        require(report, row, "persona_id", "first_name", "is_demo")
        check_id(report, row, "persona_id", "per_")
        check_allowed(report, row, "is_demo", YES_NO)
    seen: set[tuple[str, str]] = set()
    for row in sheets["persona_answers"]:
        require(report, row, "persona_id", "field_id", "answer_state")
        check_known(report, row, "persona_id", known, PERSONAS)
        check_known(report, row, "field_id", fields.types, "the questions or documents tabs")
        check_allowed(report, row, "answer_state", ANSWER_STATES)
        pair = (row["persona_id"], row["field_id"])
        if pair in seen:
            report.fail(row, "field_id", "this persona already has an answer for this field.")
        seen.add(pair)
        _check_answer(row, fields, report)
    _check_expected(sheets, known, report)


def _check_answer(row: Row, fields: Fields, report: Report) -> None:
    state, field_id = row["answer_state"], row["field_id"]
    if state == "prefer_not_to_say" and fields.classes.get(field_id, "none") == "none":
        report.fail(row, "answer_state", "prefer_not_to_say is only for sensitive questions.")
    if state != "answered" or field_id not in fields.types:
        return
    value_type = fields.types[field_id]
    value = row["value"]
    if value_type == "number_range":
        check_range_cells(report, row)
        if not (value or row["range_min"] or row["range_max"]):
            report.fail(row, "range_min", "an answered number needs a value or a range.")
        check_number(report, row, "value")
        return
    if value_type != "multi_enum":  # picking none of the options is a real answer
        require(report, row, "value")
    if not value:
        return
    if value_type in ("boolean", "document"):
        check_allowed(report, row, "value", TRUE_FALSE)
    elif value_type == "month" and not MONTH.fullmatch(value):
        report.fail(row, "value", f'"{value}" must be a month written YYYY-MM.')
    elif field_id in fields.options:
        values = split_list(value) if value_type == "multi_enum" else [value]
        for item in values:
            if item not in fields.options[field_id]:
                report.fail(row, "value", f'"{item}" is not an answer to this question.')


def _check_expected(sheets: Sheets, personas: set[str], report: Report) -> None:
    known = opportunity_ids(sheets)
    owner = {row["condition_id"]: row["opportunity_id"] for row in sheets["conditions"]}
    seen: set[tuple[str, str]] = set()
    for row in sheets["persona_expected"]:
        require(
            report,
            row,
            "persona_id",
            "opportunity_id",
            "expected_status",
            "expected_timing_state",
            "worked_by_initials",
        )
        check_known(report, row, "persona_id", personas, PERSONAS)
        check_known(report, row, "opportunity_id", known, OPPORTUNITIES)
        check_allowed(report, row, "expected_status", EXPECTED_STATUSES)
        check_allowed(report, row, "expected_timing_state", EXPECTED_TIMING)
        pair = (row["persona_id"], row["opportunity_id"])
        if pair in seen:
            report.fail(row, "opportunity_id", "this persona already has a row for this one.")
        seen.add(pair)
        for condition_id in split_list(row["expected_gap_condition_ids"]):
            if owner.get(condition_id) != row["opportunity_id"]:
                report.fail(
                    row,
                    "expected_gap_condition_ids",
                    f'"{condition_id}" is not a condition of this opportunity.',
                )


def check_expected_coverage(sheets: Sheets, included: list[str], report: Report) -> None:
    """Every persona needs a hand-worked row for every opportunity in the pack."""
    worked: dict[str, set[str]] = defaultdict(set)
    for row in sheets["persona_expected"]:
        worked[row["persona_id"]].add(row["opportunity_id"])
    for persona in sheets["personas"]:
        for opportunity_id in included:
            if opportunity_id not in worked[persona["persona_id"]]:
                report.fail_at(
                    "persona_expected",
                    "opportunity_id",
                    persona["persona_id"],
                    f"this persona has no hand-worked row for {opportunity_id}.",
                )


def _answer_value(row: Row, value_type: str):
    value = row["value"]
    if value_type == "number_range":
        if value:
            exact = to_number(value) if NUMBER.fullmatch(value) else value
            return {"min": exact, "max": exact}
        bounds = {}
        if row["range_min"]:
            bounds["min"] = to_number(row["range_min"])
        if row["range_max"]:
            bounds["max"] = to_number(row["range_max"])
        return bounds
    if value_type in ("boolean", "document"):
        return value == "true"
    if value_type == "multi_enum":
        return split_list(value)
    return value


def persona_records(sheets: Sheets, fields: Fields, included: list[str]) -> list[dict]:
    answers: dict[str, dict] = defaultdict(dict)
    for row in sheets["persona_answers"]:
        state = row["answer_state"]
        if state == "unanswered":
            continue
        answer: dict = {"state": state}
        if state == "answered":
            answer["value"] = _answer_value(row, fields.types[row["field_id"]])
        answers[row["persona_id"]][row["field_id"]] = answer
    expected: dict[str, list[dict]] = defaultdict(list)
    for row in sheets["persona_expected"]:
        if row["opportunity_id"] in included:
            expected[row["persona_id"]].append(
                {
                    "opportunity_id": row["opportunity_id"],
                    "expected_status": row["expected_status"],
                    "expected_timing_state": row["expected_timing_state"],
                    "expected_gap_condition_ids": split_list(row["expected_gap_condition_ids"]),
                    "worked_by_initials": row["worked_by_initials"],
                    "working_note": row["working_note"] or None,
                }
            )
    return [
        {
            "persona_id": row["persona_id"],
            "first_name": row["first_name"],
            "is_demo": row["is_demo"] == "yes",
            "description": row["description"] or None,
            "answers": answers[row["persona_id"]],
            "interest_cards": [],
            "interest_step_done": False,
            "expected": expected[row["persona_id"]],
        }
        for row in sheets["personas"]
    ]
