"""Filter flags the build sets so the app parses no conditions (CONTRACTS §3.2, ADR-0042)."""

from collections import defaultdict

from tools.build_pack.check_questions import Fields
from tools.build_pack.rules import split_list
from tools.build_pack.sheets import Row

GENDER_FIELD = "f_gender"
FEMALE_VALUES = {"female"}


def _allowed_gender_values(row: Row, fields: Fields) -> set[str] | None:
    """The gender answers a condition lets through, or None when that can't be told."""
    operator = row["operator"]
    listed = set(split_list(row["value"])) if operator in ("in", "not_in") else {row["value"]}
    options = fields.options.get(GENDER_FIELD)
    if operator in ("eq", "in"):
        return listed & options if options else listed
    if operator in ("neq", "not_in") and options:
        return options - listed
    return None


def girls_only(conditions: list[Row], fields: Fields) -> bool:
    """True if one condition group lets only the female answer(s) through on every alternative."""
    groups: dict[str, list[Row]] = defaultdict(list)
    for row in conditions:
        groups[row["group_id"]].append(row)
    for alternatives in groups.values():
        if any(row["field_id"] != GENDER_FIELD for row in alternatives):
            continue
        allowed = [_allowed_gender_values(row, fields) for row in alternatives]
        if all(values and values <= FEMALE_VALUES for values in allowed):
            return True
    return False


def exam_needed(opportunity_type: str, conditions: list[Row]) -> bool:
    """True for an entrance exam, or when any condition's fix is to pass an exam."""
    exam_fix = any(row["fix_type"] == "exam" for row in conditions)
    return opportunity_type == "entrance_exam" or exam_fix
