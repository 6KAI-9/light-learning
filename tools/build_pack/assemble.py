"""Decides which opportunities ship and builds their pack records (CONTRACTS §2.3, §3.2)."""

from collections import defaultdict
from dataclasses import dataclass, field

from tools.build_pack.check_questions import Fields
from tools.build_pack.flags import exam_needed, girls_only
from tools.build_pack.report import Report
from tools.build_pack.rules import is_verified, split_list, to_number
from tools.build_pack.schema import FLAGGING_CLASSES, LIST_OPERATORS, NO_VALUE_OPERATORS
from tools.build_pack.sheets import Row, Sheets

CHILD_TABS = ("conditions", "timing", "documents", "pathway_steps")
NEEDED = {
    "conditions": "no eligibility condition",
    "timing": "no timing row",
    "documents": "no document",
    "pathway_steps": "no pathway step",
}


@dataclass
class Selection:
    included: list[Row] = field(default_factory=list)
    children: dict[str, dict[str, list[Row]]] = field(default_factory=dict)
    links: dict[str, list[Row]] = field(default_factory=dict)
    excluded: list[dict] = field(default_factory=list)
    dropped_links: list[dict] = field(default_factory=list)

    @property
    def included_ids(self) -> list[str]:
        return [row["opportunity_id"] for row in self.included]

    def shipped_rows(self) -> list[Row]:
        rows = list(self.included)
        for opportunity_id in self.included_ids:
            for tab in CHILD_TABS:
                rows.extend(self.children[tab][opportunity_id])
            rows.extend(self.links[opportunity_id])
        return rows


def _unverified_reason(row: Row) -> str:
    return (
        f"{row.tab} tab, row {row.number} ({row.key}) does not have two different sets of initials"
    )


def select_opportunities(sheets: Sheets, report: Report) -> Selection:
    """Unverified rows remove their whole opportunity; a verified but incomplete one is an error."""
    selection = Selection()
    for tab in CHILD_TABS:
        grouped: dict[str, list[Row]] = defaultdict(list)
        for row in sheets[tab]:
            grouped[row["opportunity_id"]].append(row)
        selection.children[tab] = grouped

    selection.links = defaultdict(list)
    for row in sheets["learning_links"]:
        if is_verified(row):
            selection.links[row["opportunity_id"]].append(row)
        else:
            selection.dropped_links.append(
                {"link_id": row["link_id"], "reason": _unverified_reason(row)}
            )

    for row in sheets["opportunities"]:
        opportunity_id = row["opportunity_id"]
        unverified = [row] if not is_verified(row) else []
        for tab in CHILD_TABS:
            unverified += [c for c in selection.children[tab][opportunity_id] if not is_verified(c)]
        if unverified:
            reason = "; ".join(_unverified_reason(item) for item in unverified)
            selection.excluded.append({"opportunity_id": opportunity_id, "reason": reason})
            continue
        before = len(report.problems)
        for tab, missing in NEEDED.items():
            if not selection.children[tab][opportunity_id]:
                report.fail_at(
                    tab,
                    "opportunity_id",
                    opportunity_id,
                    f"this verified opportunity has {missing}. Add it, or remove the opportunity.",
                )
        for column in ("where_type", "where_text_en"):
            if not row[column]:
                report.fail(
                    row, column, "this verified opportunity doesn't say where to go to apply."
                )
        if len(report.problems) == before:
            selection.included.append(row)
    return selection


def _source(row: Row, with_language: bool = False) -> dict:
    source = {"url": row["source_url"], "quote": row["source_quote"]}
    if with_language:
        source["quote_language"] = row["quote_language"]
    source["date_checked"] = row["date_checked"]
    return source


def _condition_value(row: Row):
    operator = row["operator"]
    if operator in NO_VALUE_OPERATORS:
        return None
    if operator in LIST_OPERATORS:
        return split_list(row["value"])
    if row["condition_type"] in ("number", "age"):
        return to_number(row["value"])
    return row["value"]


def _condition(row: Row, spoken: dict[str, str]) -> dict:
    fixable = row["fix_type"] != "cannot_change"
    return {
        "condition_id": row["condition_id"],
        "group_id": row["group_id"],
        "field_id": row["field_id"],
        "condition_type": row["condition_type"],
        "operator": row["operator"],
        "value": _condition_value(row),
        "value_2": to_number(row["value_2"]) if row["value_2"] else None,
        "as_of_date": row["as_of_date"] or None,
        "fix_type": row["fix_type"],
        "fix_step_en": row["fix_step_en"] or None,
        "spoken_without_numbers_en": spoken.get(f"cond.{row['condition_id']}.step"),
        "step_key": f"cond.{row['condition_id']}.step" if fixable else None,
        "source": _source(row, with_language=True),
    }


def _document(row: Row) -> dict:
    return {
        "document_id": row["document_id"],
        "name_en": row["name_en"],
        "where_to_get_en": row["where_to_get_en"],
        "required": row["required"] == "yes",
        "reveals_sensitive": row["reveals_sensitive"],
        "name_key": f"doc.{row['document_id']}.name",
        "where_key": f"doc.{row['document_id']}.where",
        "source": _source(row),
    }


def _step(row: Row) -> dict:
    return {
        "step_id": row["step_id"],
        "step_order": int(row["step_order"]),
        "step_phase": row["step_phase"],
        "text_en": row["text_en"],
        "text_key": f"step.{row['step_id']}.text",
        "source": _source(row),
    }


def _link(row: Row) -> dict:
    return {
        "link_id": row["link_id"],
        "step_id": row["step_id"],
        "title_en": row["title_en"],
        "url": row["url"],
        "provider": row["provider"],
        "source": _source(row),
    }


def _timing(row: Row) -> dict:
    return {
        "timing_id": row["timing_id"],
        "timing_kind": row["timing_kind"],
        "opens_on": row["opens_on"] or None,
        "closes_on": row["closes_on"] or None,
        "source": _source(row),
    }


def sensitive_reasons(conditions: list[Row], documents: list[Row], fields: Fields) -> list[str]:
    """The build alone sets the flag (DAT-2, CONTRACTS §3.2)."""
    classes = {fields.classes.get(row["field_id"], "none") for row in conditions}
    classes |= {row["reveals_sensitive"] for row in documents}
    return sorted(classes & FLAGGING_CLASSES)


def opportunity_record(
    row: Row,
    selection: Selection,
    fields: Fields,
    spoken: dict[str, str] | None = None,
    adr42: bool = True,
) -> dict:
    spoken = spoken or {}
    opportunity_id = row["opportunity_id"]
    conditions = selection.children["conditions"][opportunity_id]
    documents = selection.children["documents"][opportunity_id]
    steps = sorted(
        selection.children["pathway_steps"][opportunity_id], key=lambda s: int(s["step_order"])
    )
    reasons = sensitive_reasons(conditions, documents, fields)
    blank_to_none = lambda column: row[column] or None  # noqa: E731
    record = {
        "opportunity_id": opportunity_id,
        "name_en": row["name_en"],
        "name_key": f"opp.{opportunity_id}.name",
        "name_official": blank_to_none("name_official"),
        "name_official_language": blank_to_none("name_official_language"),
        "type": row["type"],
        "provider": row["provider"],
        "geographic_scope": row["geographic_scope"],
        "district": blank_to_none("district"),
        "state": blank_to_none("state"),
        "needs_relocation": row["needs_relocation"] == "yes",
        "stages": split_list(row["stages"]),
        "benefit_text": row["benefit_text"],
        "benefit_source_url": blank_to_none("benefit_source_url"),
        "benefit_quote": blank_to_none("benefit_quote"),
        "where_type": row["where_type"],
        "where_text_en": row["where_text_en"],
        "official_url": row["official_url"],
        "trade_tags": split_list(row["trade_tags"]),
        "official_text": blank_to_none("official_text"),
        "source": _source(row),
        "sensitive": bool(reasons),
        "sensitive_reasons": reasons,
        "conditions": [_condition(item, spoken) for item in conditions],
        "documents": [_document(item) for item in documents],
        "pathway_steps": [_step(item) for item in steps],
        "learning_links": [_link(item) for item in selection.links[opportunity_id]],
        "timing_rows": [_timing(item) for item in selection.children["timing"][opportunity_id]],
        "verified_by": [row["checker_1_initials"], row["checker_2_initials"]],
        "explanation_key": f"opp.{opportunity_id}.explanation",
    }
    if adr42:  # ADR-0042 fields sit after official_text; a sheet without them builds as before
        extra = {
            "streams": split_list(row["streams"]),
            "pwd_relevant": row["pwd_relevant"] == "yes",
            "girls_only": girls_only(conditions, fields),
            "exam_needed": exam_needed(row["type"], conditions),
        }
        position = list(record).index("source")
        items = list(record.items())
        record = dict(items[:position] + list(extra.items()) + items[position:])
    return record
