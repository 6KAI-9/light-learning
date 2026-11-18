"""Checks for questions and their options (CONTRACTS §1.3, §2.2.7, ADR-0022)."""

import re
from collections import defaultdict
from dataclasses import dataclass, field
from pathlib import Path

from tools.build_pack.report import Report
from tools.build_pack.rules import (
    check_allowed,
    check_id,
    check_known,
    check_number,
    check_unique,
    check_whole,
    require,
    split_list,
    to_number,
)
from tools.build_pack.schema import (
    EDUCATION_STAGES,
    RESERVED_FIELDS,
    SENSITIVE_CLASSES,
    TIERS,
    VALUE_TYPES,
)
from tools.build_pack.sheets import Row, Sheets

VALUE_OPTION_TYPES = {"enum", "multi_enum", "boolean", "document"}
TRUE_FALSE = {"true", "false"}
PICTURE_ID = re.compile(r"[a-z0-9_]+")


@dataclass
class Fields:
    """What each answerable field is: its type, allowed answers and sensitive class."""

    types: dict[str, str] = field(default_factory=dict)
    options: dict[str, set[str]] = field(default_factory=dict)
    classes: dict[str, str] = field(default_factory=dict)


def collect_fields(sheets: Sheets) -> Fields:
    fields = Fields(types=dict(RESERVED_FIELDS))
    fields.options["f_education_stage"] = set(EDUCATION_STAGES)
    for row in sheets["documents"]:
        fields.types[row["document_id"]] = "document"
    options_by_question: dict[str, list[Row]] = defaultdict(list)
    for option in sheets["question_options"]:
        options_by_question[option["question_id"]].append(option)
    for row in sheets["questions"]:
        field_id = row["field_id"]
        fields.types.setdefault(field_id, row["value_type"])
        fields.classes[field_id] = row["sensitive_class"]
        values = {o["value"] for o in options_by_question[row["question_id"]] if o["value"]}
        if values and row["value_type"] in ("enum", "multi_enum"):
            fields.options[field_id] = values
    return fields


def _check_picture(row: Row, pictures: Path, report: Report) -> None:
    picture = row["picture_id"]
    if not picture:
        return
    if not PICTURE_ID.fullmatch(picture) or not (pictures / f"{picture}.svg").is_file():
        report.fail(
            row,
            "picture_id",
            f'there is no picture "{picture}.svg" in {pictures}. '
            "Ask the app team to add it, or correct the name.",
        )


def check_questions(sheets: Sheets, fields: Fields, pictures: Path, report: Report) -> None:
    rows = sheets["questions"]
    check_unique(report, rows, "question_id")
    check_unique(report, rows, "field_id")
    interest_count = sum(1 for row in rows if row["tier"] == "2")
    for row in rows:
        require(
            report,
            row,
            "question_id",
            "field_id",
            "value_type",
            "tier",
            "sensitive_class",
            "prompt_en",
            "priority",
            "picture_id",
        )
        check_id(report, row, "question_id", "q_")
        check_allowed(report, row, "value_type", VALUE_TYPES)
        check_allowed(report, row, "tier", TIERS)
        check_allowed(report, row, "sensitive_class", SENSITIVE_CLASSES)
        check_whole(report, row, "priority")
        _check_picture(row, pictures, report)
        _check_field(row, report)
        _check_dependency(row, fields, report)
        tier, sensitive = row["tier"], row["sensitive_class"]
        if sensitive not in ("", "none") and tier != "3":
            report.fail(row, "tier", "a sensitive question must be tier 3.")
        if tier == "3" and sensitive == "none":
            report.fail(row, "sensitive_class", "a tier 3 question needs a sensitive class.")
        if tier == "2" and interest_count > 1:
            report.fail(row, "tier", "only the one interest question can be tier 2.")
    _check_options(sheets, pictures, report)


def _check_field(row: Row, report: Report) -> None:
    field_id, value_type = row["field_id"], row["value_type"]
    if not field_id:
        return
    expected_prefix = "doc_" if value_type == "document" else "f_"
    check_id(report, row, "field_id", expected_prefix)
    reserved = RESERVED_FIELDS.get(field_id)
    if reserved and value_type and value_type != reserved:
        report.fail(row, "value_type", f"{field_id} is a reserved field of type {reserved}.")


def _check_dependency(row: Row, fields: Fields, report: Report) -> None:
    if bool(row["depends_on_field"]) != bool(row["depends_on_values"]):
        column = "depends_on_values" if row["depends_on_field"] else "depends_on_field"
        report.fail(row, column, "fill both depends_on columns, or neither.")
    check_known(report, row, "depends_on_field", fields.types, "the questions tab")


def _check_options(sheets: Sheets, pictures: Path, report: Report) -> None:
    questions = {row["question_id"]: row for row in sheets["questions"]}
    rows = sheets["question_options"]
    check_unique(report, rows, "option_id")
    by_question: dict[str, list[Row]] = defaultdict(list)
    for row in rows:
        require(report, row, "option_id", "question_id", "option_order", "label_en", "picture_id")
        check_id(report, row, "option_id", "opt_")
        check_known(report, row, "question_id", questions, "the questions tab")
        check_whole(report, row, "option_order")
        _check_picture(row, pictures, report)
        by_question[row["question_id"]].append(row)
        question = questions.get(row["question_id"])
        if question is not None:
            _check_option_value(row, question, report)
    for question_id, question in questions.items():
        needs_options = question["value_type"] != "month"
        if question_id and needs_options and not by_question[question_id]:
            report.fail_at(
                "question_options", "question_id", question_id, "this question has no options."
            )
        orders = [row["option_order"] for row in by_question[question_id]]
        for row in by_question[question_id]:
            if orders.count(row["option_order"]) > 1:
                report.fail(row, "option_order", "two options of this question share this number.")


def _check_option_value(row: Row, question: Row, report: Report) -> None:
    value_type = question["value_type"]
    if value_type in VALUE_OPTION_TYPES:
        require(report, row, "value")
    if value_type in ("boolean", "document"):
        check_allowed(report, row, "value", TRUE_FALSE)
    if value_type == "number_range":
        if not row["range_min"] and not row["range_max"]:
            report.fail(row, "range_min", "a number option needs range_min, range_max or both.")
        check_whole(report, row, "range_min")
        check_whole(report, row, "range_max")
    if row["interest_tags"] and question["tier"] != "2":
        report.fail(row, "interest_tags", "only the interest question's options have tags.")


def option_record(row: Row, value_type: str) -> dict:
    value: str | bool | None = row["value"] or None
    if value_type in ("boolean", "document"):
        value = row["value"] == "true"
    elif value_type not in ("enum", "multi_enum"):
        value = None
    return {
        "option_id": row["option_id"],
        "option_order": int(row["option_order"]),
        "label_key": f"option.{row['option_id']}",
        "label_en": row["label_en"],
        "picture_id": row["picture_id"],
        "value": value,
        "range_min": int(row["range_min"]) if row["range_min"] else None,
        "range_max": int(row["range_max"]) if row["range_max"] else None,
        "interest_tags": split_list(row["interest_tags"]),
    }


def question_records(sheets: Sheets) -> list[dict]:
    options: dict[str, list[Row]] = defaultdict(list)
    for row in sheets["question_options"]:
        options[row["question_id"]].append(row)
    records = []
    for row in sheets["questions"]:
        ordered = sorted(options[row["question_id"]], key=lambda o: int(o["option_order"]))
        records.append(
            {
                "question_id": row["question_id"],
                "field_id": row["field_id"],
                "value_type": row["value_type"],
                "tier": int(row["tier"]),
                "sensitive_class": row["sensitive_class"],
                "prompt_key": f"prompt.{row['question_id']}",
                "prompt_en": row["prompt_en"],
                "depends_on_field": row["depends_on_field"] or None,
                "depends_on_values": split_list(row["depends_on_values"]) or None,
                "priority": int(row["priority"]),
                "picture_id": row["picture_id"],
                "options": [option_record(option, row["value_type"]) for option in ordered],
            }
        )
    return records


def check_range_cells(report: Report, row: Row) -> None:
    """A min and max given in digits, with the lower one first."""
    check_number(report, row, "range_min")
    check_number(report, row, "range_max")
    low, high = row["range_min"], row["range_max"]
    try:
        if low and high and to_number(low) > to_number(high):
            report.fail(row, "range_max", "range_max is below range_min.")
    except ValueError:
        return
