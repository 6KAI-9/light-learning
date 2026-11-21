"""The portal files of a data pack: links.json, faq.json and the state (CONTRACTS §3, §3.1)."""

import re
from dataclasses import dataclass, field

from tools.build_pack.report import Report
from tools.build_pack.rules import is_verified
from tools.build_pack.schema import FAQ_GROUPS, FAQ_MAX, FAQ_MIN
from tools.build_pack.sheets import Row, Sheets

NOT_ALPHANUMERIC = re.compile(r"[^a-z0-9]+")


def slug(text: str) -> str:
    """'Andhra Pradesh' and 'andhra_pradesh' are the same state: andhra_pradesh."""
    return NOT_ALPHANUMERIC.sub("_", text.strip().lower()).strip("_")


@dataclass
class State:
    code: str
    name: str


def derive_state(sheets: Sheets, override: str, report: Report) -> State | None:
    """The state of this pack: from the state-scope opportunity rows, or `--state`."""
    names: dict[str, str] = {}
    for row in sheets["opportunities"]:
        if row["geographic_scope"] == "state" and row["state"]:
            names.setdefault(slug(row["state"]), row["state"])
    if override:
        code = slug(override)
        return State(code, names.get(code, override.replace("_", " ").title()))
    if len(names) == 1:
        code, name = next(iter(names.items()))
        return State(code, name)
    reason = (
        "this sheet names more than one state, so the pack can't tell which is its own: "
        + ", ".join(sorted(names.values()))
        + ". Write each state the same way on every row, or build with --state."
        if names
        else "no opportunity says which state this district is in. Fill the state column on a "
        "state-level opportunity, or build with --state <state>."
    )
    report.fail_at("opportunities", "state", "", reason)
    return None


@dataclass
class Portal:
    """Verified links and FAQ rows that ship, plus what was left out and why."""

    links: list[Row] = field(default_factory=list)
    faq: list[Row] = field(default_factory=list)
    dropped_links: list[dict] = field(default_factory=list)
    dropped_faq: list[dict] = field(default_factory=list)


def select_portal(sheets: Sheets, included_ids: list[str]) -> Portal:
    portal = Portal()
    for row in sheets["links"]:
        if is_verified(row):
            portal.links.append(row)
        else:
            portal.dropped_links.append(
                {
                    "link_id": row["link_id"],
                    "reason": f"links tab, row {row.number} ({row.key}) does not have two "
                    "different sets of initials",
                }
            )
    for row in sheets["faq"]:
        if row["opportunity_id"] and row["opportunity_id"] not in included_ids:
            portal.dropped_faq.append(
                {
                    "faq_id": row["faq_id"],
                    "reason": f"faq tab, row {row.number} ({row.key}) is about "
                    f"{row['opportunity_id']}, which is not in this pack",
                }
            )
        else:
            portal.faq.append(row)
    return portal


def link_record(row: Row) -> dict:
    return {
        "link_id": row["link_id"],
        "url": row["url"],
        "geographic_scope": row["geographic_scope"],
        "state": slug(row["state"]) if row["geographic_scope"] == "state" else None,
        "icon": row["icon"] or None,
        "sort_order": int(row["sort_order"]),
        "date_checked": row["date_checked"],
        "verified_by": [row["checker_1_initials"], row["checker_2_initials"]],
        "name_key": f"link.{row['link_id']}.name",
        "description_key": f"link.{row['link_id']}.description",
    }


def faq_record(row: Row) -> dict:
    return {
        "faq_id": row["faq_id"],
        "group": row["group"],
        "sort_order": int(row["sort_order"]),
        "source_url": row["source_url"] or None,
        "opportunity_id": row["opportunity_id"] or None,
        "date_checked": row["date_checked"] or None,
        "question_key": f"faq.{row['faq_id']}.question",
        "answer_key": f"faq.{row['faq_id']}.answer",
    }


def link_records(portal: Portal) -> list[dict]:
    return sorted(
        (link_record(row) for row in portal.links), key=lambda r: (r["sort_order"], r["link_id"])
    )


def faq_records(portal: Portal) -> list[dict]:
    return sorted(
        (faq_record(row) for row in portal.faq), key=lambda r: (r["sort_order"], r["faq_id"])
    )


def portal_strings(portal: Portal, state: State) -> dict[str, str]:
    """English sentences of the portal files and the state name, keyed as CONTRACTS §4.4."""
    found = {f"state.{state.code}.name": state.name}
    for row in portal.links:
        found[f"link.{row['link_id']}.name"] = row["name_en"]
        found[f"link.{row['link_id']}.description"] = row["description_en"]
    for row in portal.faq:
        found[f"faq.{row['faq_id']}.question"] = row["question_en"]
        found[f"faq.{row['faq_id']}.answer"] = row["answer_en"]
    return found


def faq_warnings(portal: Portal) -> list[str]:
    """Row 58 wants 15 to 20 questions in all seven groups. A short list is a content miss."""
    if not portal.faq:
        return []
    warnings = []
    count = len(portal.faq)
    if not FAQ_MIN <= count <= FAQ_MAX:
        warnings.append(f"The FAQ has {count} questions: it needs {FAQ_MIN} to {FAQ_MAX} (NAV-3).")
    missing = [g for g in FAQ_GROUPS if not any(row["group"] == g for row in portal.faq)]
    if missing:
        warnings.append(f"The FAQ has no question in: {', '.join(missing)} (NAV-3).")
    return warnings
