"""The data-sheet template must match docs/CONTRACTS.md §2 exactly.

The expected columns are transcribed by hand from the contract, so a template that drifts from
it fails here.
"""

import csv
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
TEMPLATE = ROOT / "data" / "drafts" / "template"
GUIDE = TEMPLATE / "GUIDE.md"

EVIDENCE = [
    "source_url",
    "source_quote",
    "date_checked",
    "checker_1_initials",
    "checker_2_initials",
]
REVIEW = [
    "key",
    "source_hash",
    "text_en",
    "draft_text",
    "final_text",
    "reviewer_initials",
    "reviewed_on",
]

TABS = {
    "opportunities": [
        "opportunity_id",
        "name_en",
        "name_official",
        "name_official_language",
        "type",
        "provider",
        "geographic_scope",
        "district",
        "state",
        "needs_relocation",
        "stages",
        "benefit_text",
        "benefit_source_url",
        "benefit_quote",
        "where_type",
        "where_text_en",
        "official_url",
        "trade_tags",
        "official_text",
        "streams",
        "streams_source_url",
        "streams_quote",
        "pwd_relevant",
        *EVIDENCE,
    ],
    "conditions": [
        "condition_id",
        "opportunity_id",
        "group_id",
        "field_id",
        "condition_type",
        "operator",
        "value",
        "value_2",
        "as_of_date",
        "fix_type",
        "fix_step_en",
        "quote_language",
        *EVIDENCE,
    ],
    "documents": [
        "document_id",
        "opportunity_id",
        "name_en",
        "where_to_get_en",
        "required",
        "reveals_sensitive",
        *EVIDENCE,
    ],
    "pathway_steps": [
        "step_id",
        "opportunity_id",
        "step_order",
        "step_phase",
        "text_en",
        *EVIDENCE,
    ],
    "timing": [
        "timing_id",
        "opportunity_id",
        "timing_kind",
        "opens_on",
        "closes_on",
        *EVIDENCE,
    ],
    "learning_links": [
        "link_id",
        "opportunity_id",
        "step_id",
        "title_en",
        "url",
        "provider",
        *EVIDENCE,
    ],
    "questions": [
        "question_id",
        "field_id",
        "value_type",
        "tier",
        "sensitive_class",
        "prompt_en",
        "depends_on_field",
        "depends_on_values",
        "priority",
        "picture_id",
    ],
    "question_options": [
        "option_id",
        "question_id",
        "option_order",
        "label_en",
        "picture_id",
        "value",
        "range_min",
        "range_max",
        "interest_tags",
    ],
    "personas": ["persona_id", "first_name", "is_demo", "description"],
    "persona_answers": [
        "persona_id",
        "field_id",
        "answer_state",
        "value",
        "range_min",
        "range_max",
    ],
    "persona_expected": [
        "persona_id",
        "opportunity_id",
        "expected_status",
        "expected_timing_state",
        "expected_gap_condition_ids",
        "worked_by_initials",
        "working_note",
    ],
    "links": [
        "link_id",
        "name_en",
        "description_en",
        "url",
        "geographic_scope",
        "state",
        "icon",
        "sort_order",
        "date_checked",
        "checker_1_initials",
        "checker_2_initials",
    ],
    "faq": [
        "faq_id",
        "group",
        "sort_order",
        "question_en",
        "answer_en",
        "source_url",
        "opportunity_id",
        "date_checked",
    ],
    "strings": ["key", "category", "text_en", "slots", "spoken_without_numbers_en"],
    "review_hi": REVIEW,
    "review_te": REVIEW,
}

ALLOWED_VALUES = {
    "type": [
        "scholarship",
        "apprenticeship",
        "entrance_exam",
        "iti_seat",
        "polytechnic_seat",
        "internship",
        "free_course",
        "certification",
    ],
    "stream": ["science", "commerce", "arts_humanities", "technical"],
    "faq_group": [
        "getting_started",
        "privacy_safety",
        "eligibility",
        "documents",
        "for_teachers",
        "for_families",
        "accessibility",
    ],
    "geographic_scope": ["district", "state", "national"],
    "stages": ["class_9_10", "class_11_12", "iti_polytechnic", "degree"],
    "yes_no": ["yes", "no"],
    "where_type": ["office", "portal", "both"],
    "condition_type": ["choice", "multi_choice", "flag", "number", "age", "document"],
    "operator": [
        "eq",
        "neq",
        "in",
        "not_in",
        "contains_any",
        "contains_none",
        "is_true",
        "is_false",
        "gte",
        "gt",
        "lte",
        "lt",
        "between",
        "age_gte",
        "age_gt",
        "age_lte",
        "age_lt",
        "age_between",
        "has_document",
    ],
    "fix_type": ["document", "action", "wait", "exam", "cannot_change"],
    "reveals_sensitive": [
        "none",
        "caste",
        "income",
        "disability",
        "religion_minority",
        "family_circumstance",
    ],
    "sensitive_class": [
        "none",
        "caste",
        "income",
        "disability",
        "religion_minority",
        "family_circumstance",
        "documents_held",
    ],
    "timing_kind": ["announced_window", "rolling", "listed_open", "last_cycle"],
    "step_phase": ["prepare", "apply", "after_apply"],
    "value_type": ["enum", "multi_enum", "boolean", "number_range", "month", "document"],
    "tier": ["1", "2", "3"],
    "answer_state": ["answered", "unknown", "prefer_not_to_say", "unanswered"],
    "expected_status": ["eligible", "near", "need_info", "not_eligible"],
    "expected_timing_state": [
        "open_now",
        "closing_soon",
        "rolling",
        "opens_later",
        "closed_this_cycle",
    ],
}


def read_rows(tab: str) -> list[list[str]]:
    with (TEMPLATE / f"{tab}.csv").open(newline="", encoding="utf-8") as handle:
        return list(csv.reader(handle))


@pytest.mark.parametrize("tab", sorted(TABS))
def test_tab_has_exactly_the_contract_columns(tab: str) -> None:
    assert read_rows(tab)[0] == TABS[tab]


@pytest.mark.parametrize("tab", sorted(TABS))
def test_tab_is_header_only(tab: str) -> None:
    assert len(read_rows(tab)) == 1, "the template must carry no data rows"


def test_template_has_no_unexpected_tab() -> None:
    assert {path.stem for path in TEMPLATE.glob("*.csv")} == set(TABS)


@pytest.mark.parametrize("name", sorted(ALLOWED_VALUES))
def test_guide_lists_every_allowed_value(name: str) -> None:
    lines = [
        line
        for line in GUIDE.read_text(encoding="utf-8").splitlines()
        if line.startswith(f"| `{name}` |")
    ]
    assert len(lines) == 1, f"the guide needs one table row for {name}"
    listed = lines[0].split("|")[2].strip().strip("`").split(",")
    assert listed == ALLOWED_VALUES[name]


def test_guide_says_agents_leave_initials_blank() -> None:
    text = GUIDE.read_text(encoding="utf-8")
    assert "checker_1_initials" in text and "checker_2_initials" in text
    assert "blank" in text.lower()
