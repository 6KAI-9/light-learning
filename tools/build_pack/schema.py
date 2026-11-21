"""The sheet's columns and allowed values (CONTRACTS §0, §1.3, §1.4, §2.1, §2.2)."""

from datetime import date

DEMO_CLOCK = "2026-11-23T11:00:00+05:30"
DEMO_DATE = date(2026, 11, 23)

EVIDENCE = (
    "source_url",
    "source_quote",
    "date_checked",
    "checker_1_initials",
    "checker_2_initials",
)

COLUMNS: dict[str, tuple[str, ...]] = {
    "opportunities": (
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
        *EVIDENCE,
    ),
    "conditions": (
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
    ),
    "documents": (
        "document_id",
        "opportunity_id",
        "name_en",
        "where_to_get_en",
        "required",
        "reveals_sensitive",
        *EVIDENCE,
    ),
    "pathway_steps": (
        "step_id",
        "opportunity_id",
        "step_order",
        "step_phase",
        "text_en",
        *EVIDENCE,
    ),
    "timing": ("timing_id", "opportunity_id", "timing_kind", "opens_on", "closes_on", *EVIDENCE),
    "learning_links": (
        "link_id",
        "opportunity_id",
        "step_id",
        "title_en",
        "url",
        "provider",
        *EVIDENCE,
    ),
    "questions": (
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
    ),
    "question_options": (
        "option_id",
        "question_id",
        "option_order",
        "label_en",
        "picture_id",
        "value",
        "range_min",
        "range_max",
        "interest_tags",
    ),
    "personas": ("persona_id", "first_name", "is_demo", "description"),
    "persona_answers": (
        "persona_id",
        "field_id",
        "answer_state",
        "value",
        "range_min",
        "range_max",
    ),
    "persona_expected": (
        "persona_id",
        "opportunity_id",
        "expected_status",
        "expected_timing_state",
        "expected_gap_condition_ids",
        "worked_by_initials",
        "working_note",
    ),
}

# Optional tab (CONTRACTS §2.2.9): English sentences the language packs need.
OPTIONAL_COLUMNS: dict[str, tuple[str, ...]] = {
    "strings": ("key", "category", "text_en", "slots", "spoken_without_numbers_en"),
    # NAV-2 and NAV-3 (CONTRACTS §2.2.10, §2.2.11, ADR-0042).
    "links": (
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
    ),
    "faq": (
        "faq_id",
        "group",
        "sort_order",
        "question_en",
        "answer_en",
        "source_url",
        "opportunity_id",
        "date_checked",
    ),
}

# Columns ADR-0042 added to a required tab. A sheet exported before the change has none of them
# and still builds; a sheet with some of them must have all, so a misspelt header can't hide.
EXTRA_COLUMNS: dict[str, tuple[str, ...]] = {
    "opportunities": ("streams", "streams_source_url", "streams_quote", "pwd_relevant"),
}

TYPES = {
    "scholarship",
    "apprenticeship",
    "entrance_exam",
    "iti_seat",
    "polytechnic_seat",
    "internship",
    "free_course",
    "certification",
}
STREAMS = {"science", "commerce", "arts_humanities", "technical"}
FAQ_GROUPS = (
    "getting_started",
    "privacy_safety",
    "eligibility",
    "documents",
    "for_teachers",
    "for_families",
    "accessibility",
)
LINK_SCOPES = {"national", "state"}
# NAV-2: a link host must equal or end in one of these, unless a lead ADR adds a host by name.
LINK_HOST_SUFFIXES = ("gov.in", "nic.in", "ac.in")
LINK_HOSTS_BY_ADR: tuple[str, ...] = ()
FAQ_MIN, FAQ_MAX = 15, 20
SCOPES = {"district", "state", "national"}
STAGES = ("class_9_10", "class_11_12", "iti_polytechnic", "degree")
YES_NO = {"yes", "no"}
WHERE_TYPES = {"office", "portal", "both"}
FIX_TYPES = {"document", "action", "wait", "exam", "cannot_change"}
REVEALS_SENSITIVE = {
    "none",
    "caste",
    "income",
    "disability",
    "religion_minority",
    "family_circumstance",
}
SENSITIVE_CLASSES = REVEALS_SENSITIVE | {"documents_held"}
FLAGGING_CLASSES = REVEALS_SENSITIVE - {"none"}
TIMING_KINDS = {"announced_window", "rolling", "listed_open", "last_cycle"}
STEP_PHASES = {"prepare", "apply", "after_apply"}
VALUE_TYPES = {"enum", "multi_enum", "boolean", "number_range", "month", "document"}
TIERS = {"1", "2", "3"}
ANSWER_STATES = {"answered", "unknown", "prefer_not_to_say", "unanswered"}
EXPECTED_STATUSES = {"eligible", "near", "need_info", "not_eligible"}
EXPECTED_TIMING = {"open_now", "closing_soon", "rolling", "opens_later", "closed_this_cycle"}

OPERATORS = {
    "choice": {"eq", "neq", "in", "not_in"},
    "multi_choice": {"contains_any", "contains_none"},
    "flag": {"is_true", "is_false"},
    "number": {"gte", "gt", "lte", "lt", "between"},
    "age": {"age_gte", "age_gt", "age_lte", "age_lt", "age_between"},
    "document": {"has_document"},
}
FIELD_TYPE_FOR_CONDITION = {
    "choice": "enum",
    "multi_choice": "multi_enum",
    "flag": "boolean",
    "number": "number_range",
    "age": "month",
    "document": "document",
}
NO_VALUE_OPERATORS = {"is_true", "is_false", "has_document"}
LIST_OPERATORS = {"in", "not_in", "contains_any", "contains_none"}
TWO_BOUND_OPERATORS = {"between", "age_between"}

BIRTH_MONTH_FIELD = "f_birth_month"
RESERVED_FIELDS = {
    "f_education_stage": "enum",
    BIRTH_MONTH_FIELD: "month",
    "f_gender": "enum",
    "f_district": "enum",
    "f_can_relocate": "boolean",
}
EDUCATION_STAGES = {
    "class_9",
    "class_10",
    "class_11",
    "class_12",
    "iti",
    "polytechnic",
    "degree",
    "not_studying",
}
