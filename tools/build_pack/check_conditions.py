"""Checks for the conditions tab (CONTRACTS §1.4, §2.2.2, DAT-1)."""

import re
from datetime import date

from tools.build_pack.check_opportunities import OPPORTUNITIES, opportunity_ids
from tools.build_pack.check_questions import Fields
from tools.build_pack.report import Report
from tools.build_pack.rules import (
    NUMBER,
    check_allowed,
    check_date,
    check_evidence,
    check_id,
    check_known,
    check_number,
    check_unique,
    require,
    split_list,
    to_number,
)
from tools.build_pack.schema import (
    BIRTH_MONTH_FIELD,
    FIELD_TYPE_FOR_CONDITION,
    FIX_TYPES,
    LIST_OPERATORS,
    NO_VALUE_OPERATORS,
    OPERATORS,
    TWO_BOUND_OPERATORS,
)
from tools.build_pack.sheets import Row, Sheets

MONTHS = (
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
)
SLOT = re.compile(r"\{[a-z_]+\}")
LANGUAGE_CODE = re.compile(r"[a-z]{2,3}(-[A-Za-z0-9]+)*")


def check_conditions(sheets: Sheets, fields: Fields, report: Report) -> None:
    rows = sheets["conditions"]
    known = opportunity_ids(sheets)
    listed = {(row["opportunity_id"], row["document_id"]) for row in sheets["documents"]}
    check_unique(report, rows, "condition_id")
    group_owner: dict[str, str] = {}
    for row in rows:
        require(
            report,
            row,
            "condition_id",
            "opportunity_id",
            "group_id",
            "field_id",
            "condition_type",
            "operator",
            "fix_type",
            "quote_language",
        )
        check_evidence(report, row)
        check_id(report, row, "condition_id", "cond_")
        check_id(report, row, "group_id", "grp_")
        check_known(report, row, "opportunity_id", known, OPPORTUNITIES)
        check_allowed(report, row, "condition_type", OPERATORS)
        check_allowed(report, row, "fix_type", FIX_TYPES)
        if row["quote_language"] and not LANGUAGE_CODE.fullmatch(row["quote_language"]):
            report.fail(row, "quote_language", "use a language code such as en or hi.")
        owner = group_owner.setdefault(row["group_id"], row["opportunity_id"])
        if row["group_id"] and owner != row["opportunity_id"]:
            report.fail(row, "group_id", "this group already belongs to another opportunity.")
        _check_fix_step(row, report)
        _check_as_of_date(row, report)
        if _operator_fits(row, report):
            _check_field(row, fields, listed, report)
            _check_value(row, fields, report)


def _operator_fits(row: Row, report: Report) -> bool:
    condition_type, operator = row["condition_type"], row["operator"]
    allowed = OPERATORS.get(condition_type)
    if allowed is None or not operator:
        return False
    if operator not in allowed:
        choices = ", ".join(sorted(allowed))
        report.fail(
            row,
            "operator",
            f'"{operator}" does not work with a {condition_type} condition. '
            f"Choose one of: {choices}.",
        )
        return False
    return True


def _check_field(row: Row, fields: Fields, listed: set, report: Report) -> None:
    field_id, condition_type = row["field_id"], row["condition_type"]
    if not field_id:
        return
    actual = fields.types.get(field_id)
    if actual is None:
        report.fail(
            row,
            "field_id",
            f'"{field_id}" is not a question\'s field, a reserved field '
            "or a listed document. Check the spelling.",
        )
        return
    expected = FIELD_TYPE_FOR_CONDITION[condition_type]
    if actual != expected or (condition_type == "age" and field_id != BIRTH_MONTH_FIELD):
        report.fail(
            row,
            "field_id",
            f"a {condition_type} condition can't use {field_id}, which holds {actual} answers.",
        )
    if condition_type == "document" and (row["opportunity_id"], field_id) not in listed:
        report.fail(
            row, "field_id", f"{field_id} is not in the documents tab for this opportunity."
        )


def _check_value(row: Row, fields: Fields, report: Report) -> None:
    operator = row["operator"]
    if operator in NO_VALUE_OPERATORS:
        return
    require(report, row, "value")
    if operator in TWO_BOUND_OPERATORS:
        require(report, row, "value_2")
    elif row["value_2"]:
        report.fail(row, "value_2", "only between and age_between use an upper bound.")
    if row["condition_type"] in ("number", "age"):
        _check_bounds(row, report)
    else:
        _check_choices(row, fields, report)


def _check_bounds(row: Row, report: Report) -> None:
    check_number(report, row, "value")
    if row["operator"] not in TWO_BOUND_OPERATORS:
        return
    check_number(report, row, "value_2")
    low, high = row["value"], row["value_2"]
    if NUMBER.fullmatch(low) and NUMBER.fullmatch(high) and to_number(high) < to_number(low):
        report.fail(row, "value_2", "the upper bound is below the lower bound in value.")


def _check_choices(row: Row, fields: Fields, report: Report) -> None:
    """A mistyped answer value could never match, so it would wrongly fail every student."""
    allowed = fields.options.get(row["field_id"])
    if allowed is None:
        return
    values = split_list(row["value"]) if row["operator"] in LIST_OPERATORS else [row["value"]]
    for value in values:
        if value and value not in allowed:
            choices = ", ".join(sorted(allowed))
            report.fail(
                row, "value", f'"{value}" is not an answer to this question. It has: {choices}.'
            )


def _check_fix_step(row: Row, report: Report) -> None:
    fix_type = row["fix_type"]
    if fix_type and fix_type != "cannot_change":
        require(report, row, "fix_step_en")
    if re.search(r"\d", SLOT.sub("", row["fix_step_en"])):
        report.fail(
            row,
            "fix_step_en",
            "numbers can only appear as slots such as {months}, "
            "so that the sentence can be spoken whole.",
        )


def _date_forms(value: date) -> list[str]:
    day, month, year = value.day, value.month, value.year
    name = MONTHS[month - 1]
    short = name[:3]
    teens = 10 <= day % 100 <= 20
    suffix = "th" if teens else {1: "st", 2: "nd", 3: "rd"}.get(day % 10, "th")
    forms = [value.isoformat()]
    for separator in "-/.":
        forms += [
            f"{day:02d}{separator}{month:02d}{separator}{year}",
            f"{day}{separator}{month}{separator}{year}",
        ]
    for label in (name, short):
        for shown in (str(day), f"{day:02d}", f"{day}{suffix}"):
            forms += [f"{shown} {label} {year}", f"{shown} {label}, {year}"]
            forms += [f"{label} {shown}, {year}", f"{label} {shown} {year}"]
    return forms


def _check_as_of_date(row: Row, report: Report) -> None:
    parsed = check_date(report, row, "as_of_date")
    if not row["as_of_date"]:
        return
    if row["condition_type"] and row["condition_type"] != "age":
        report.fail(row, "as_of_date", "only age conditions use an as-of date.")
    if parsed is None or row["quote_language"] != "en":
        return  # a date in another script can't be matched here; the two checkers confirm it
    quote = " ".join(row["source_quote"].split()).casefold()
    if not any(form.casefold() in quote for form in _date_forms(parsed)):
        report.fail(
            row,
            "as_of_date",
            "this date must appear in the quoted sentence. "
            "Check the date, or quote the sentence that states it.",
        )
