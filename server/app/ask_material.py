"""The material the answer provider reads: a slimmed, compact copy of the pack records.

Slimming only removes what the model cannot use (empty values, lookup keys, internal IDs). Every
human-readable text, official quote and source URL passes through unchanged (ENG-5). The full
pack is still what `ask_logic.ground` checks citations against."""

from __future__ import annotations

import json
from collections import Counter
from collections.abc import Mapping, Sequence
from typing import Any

# Internal identifiers never needed to read a record. `field_id` stays: it names the profile
# field a condition tests. `group_id` stays only where conditions share it (they are alternatives).
_DROPPED_KEYS = frozenset(
    {"verified_by", "condition_id", "document_id", "step_id", "timing_id", "group_id"}
)


def _is_empty(value: Any) -> bool:
    return value is None or (isinstance(value, (str, list, dict)) and len(value) == 0)


def _is_internal(key: str) -> bool:
    return key.endswith("_key") or key in _DROPPED_KEYS or "hash" in key


def _slim(node: Any, shared_groups: frozenset[str]) -> Any:
    if isinstance(node, Mapping):
        slim: dict[str, Any] = {}
        for key, value in node.items():
            if key == "group_id" and value in shared_groups:
                slim[key] = value
            elif not _is_internal(key):
                value = _slim(value, shared_groups)
                if not _is_empty(value):
                    slim[key] = value
        return slim
    if isinstance(node, list):
        return [item for item in (_slim(v, shared_groups) for v in node) if not _is_empty(item)]
    return node


def _shared_groups(record: Mapping[str, Any]) -> frozenset[str]:
    conditions = record.get("conditions")
    counts = Counter(
        c["group_id"]
        for c in (conditions if isinstance(conditions, list) else [])
        if isinstance(c, Mapping) and isinstance(c.get("group_id"), str)
    )
    return frozenset(group for group, n in counts.items() if n > 1)


def slim_records(records: Sequence[Mapping[str, Any]]) -> list[dict[str, Any]]:
    """A slimmed copy of each record; the input is not changed."""
    return [_slim(record, _shared_groups(record)) for record in records]


def material_json(question: str, records: Sequence[Mapping[str, Any]]) -> str:
    """The user message for either provider: the question and the slimmed records, compact."""
    return json.dumps(
        {"question": question, "records": slim_records(records)},
        ensure_ascii=False,
        separators=(",", ":"),
    )
