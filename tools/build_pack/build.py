"""Validates the sheet and builds one data pack (DAT-1–4, TIM-2, PTH-1, CONTRACTS §2.3, §3)."""

from dataclasses import dataclass, field
from pathlib import Path

from tools.build_pack.assemble import Selection, opportunity_record, select_opportunities
from tools.build_pack.check_conditions import check_conditions
from tools.build_pack.check_discovery import check_discovery
from tools.build_pack.check_interest import check_interest_tags
from tools.build_pack.check_opportunities import (
    check_documents,
    check_links,
    check_opportunities,
    check_steps,
    check_timing,
)
from tools.build_pack.check_personas import (
    check_expected_coverage,
    check_personas,
    persona_records,
)
from tools.build_pack.check_portal import check_faq, check_useful_links
from tools.build_pack.check_questions import check_questions, collect_fields, question_records
from tools.build_pack.language import build_language_pack
from tools.build_pack.output import (
    content_hash,
    file_entries,
    to_json,
    write_index,
    write_pack,
    write_release,
)
from tools.build_pack.portal import (
    Portal,
    State,
    derive_state,
    faq_records,
    faq_warnings,
    link_records,
    portal_strings,
    select_portal,
)
from tools.build_pack.report import Report
from tools.build_pack.safety import check_no_fixture_content, placeholder_items
from tools.build_pack.schema import DEMO_CLOCK, STAGES
from tools.build_pack.sheets import Sheets, read_sheets
from tools.draft_translations.sources import from_data_pack

MIN_OPPORTUNITIES = 10
MOSTLY_FLAGGED_SHARE = 0.8


@dataclass(frozen=True)
class Settings:
    sheets_dir: Path
    out_dir: Path
    pictures_dir: Path
    district: str
    version: int = 1
    fixture: bool = False
    languages: tuple[str, ...] = ()
    drafts_dir: Path | None = None
    app_version: str = ""
    clips_dir: Path | None = None
    state: str = ""

    @property
    def pack_id(self) -> str:
        return f"{self.district}-v{self.version}"


@dataclass
class BuildResult:
    built: bool
    pack_id: str = ""
    content_hash: str = ""
    opportunity_count: int = 0
    sensitive_count: int = 0
    stage_coverage: dict[str, int] = field(default_factory=dict)
    uncovered_stages: list[str] = field(default_factory=list)
    language_packs: list[str] = field(default_factory=list)
    excluded: list[dict] = field(default_factory=list)
    dropped_links: list[dict] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)

    @property
    def sensitive_share(self) -> float:
        return self.sensitive_count / self.opportunity_count if self.opportunity_count else 0.0


def _validate(sheets: Sheets, settings: Settings, report: Report):
    if not settings.fixture:
        check_no_fixture_content(sheets, settings.district, report)
    fields = collect_fields(sheets)
    check_opportunities(sheets, settings.district, report)
    check_documents(sheets, report)
    check_steps(sheets, report)
    check_timing(sheets, report)
    check_links(sheets, settings.fixture, report)
    check_questions(sheets, fields, settings.pictures_dir, report)
    check_conditions(sheets, fields, report)
    check_discovery(sheets, fields, report)
    check_useful_links(sheets, settings.fixture, report)
    check_faq(sheets, report)
    state = derive_state(sheets, settings.state, report) if sheets.adr42 else None
    check_personas(sheets, fields, report)
    selection = select_opportunities(sheets, report)
    check_expected_coverage(sheets, selection.included_ids, report)
    check_interest_tags(sheets, report)
    report.stop_if_failed()
    return fields, selection, state


def _warnings(count: int, flagged: int, uncovered: list[str], personas: int) -> list[str]:
    warnings = []
    if count < MIN_OPPORTUNITIES:
        warnings.append(f"Only {count} verified opportunities: fewer than 10 (DAT-4).")
    if uncovered:
        warnings.append(f"No verified opportunity for: {', '.join(uncovered)} (DAT-4).")
    if count and flagged / count >= MOSTLY_FLAGGED_SHARE:
        warnings.append(
            f"{flagged} of {count} opportunities are flagged sensitive. "
            "If nearly all are flagged, check the rule (DAT-2)."
        )
    if personas == 0:
        warnings.append("The personas tab is empty, so no result can be checked (DAT-5).")
    return warnings


def _write(
    sheets: Sheets,
    settings: Settings,
    selection: Selection,
    fields,
    state: State | None,
    portal: Portal,
) -> BuildResult:
    included = selection.included_ids
    spoken = {
        row["key"]: row["spoken_without_numbers_en"]
        for row in sheets["strings"]
        if row["spoken_without_numbers_en"]
    }
    opportunities = [
        opportunity_record(row, selection, fields, spoken, sheets.adr42)
        for row in selection.included
    ]
    bodies = {
        "opportunities.json": to_json({"opportunities": opportunities}),
        "questions.json": to_json({"questions": question_records(sheets)}),
        "personas.json": to_json({"personas": persona_records(sheets, fields, included)}),
    }
    if portal.links:
        bodies["links.json"] = to_json({"links": link_records(portal)})
    if portal.faq:
        bodies["faq.json"] = to_json({"faq": faq_records(portal)})
    encoded = {path: text.encode("utf-8") for path, text in bodies.items()}
    files = file_entries(encoded)
    flagged = sum(1 for item in opportunities if item["sensitive"])
    coverage = {
        stage: sum(1 for item in opportunities if stage in item["stages"]) for stage in STAGES
    }
    placeholders = placeholder_items(selection.shipped_rows())
    digest = content_hash(files)
    manifest = {
        "schema_version": 1,
        "pack_id": settings.pack_id,
        "district": settings.district,
        "version": settings.version,
        **({"state": state.code} if state else {}),
        "content_hash": digest,
        "files": files,
        "opportunity_count": len(opportunities),
        "sensitive_count": flagged,
        "stage_coverage": coverage,
        "excluded": selection.excluded,
        "demo_clock": DEMO_CLOCK,
        "has_placeholders": bool(placeholders),
        "placeholder_items": placeholders,
        "fixture": settings.fixture,
    }
    write_pack(settings.out_dir, settings.pack_id, encoded, manifest)
    write_index(settings.out_dir)
    uncovered = [stage for stage, count in coverage.items() if count == 0]
    return BuildResult(
        built=True,
        pack_id=settings.pack_id,
        content_hash=digest,
        opportunity_count=len(opportunities),
        sensitive_count=flagged,
        stage_coverage=coverage,
        uncovered_stages=uncovered,
        excluded=selection.excluded,
        dropped_links=selection.dropped_links + portal.dropped_links,
        warnings=_warnings(len(opportunities), flagged, uncovered, len(sheets["personas"]))
        + faq_warnings(portal)
        + [f"Left out FAQ row: {item['reason']}." for item in portal.dropped_faq],
    )


def build_pack(settings: Settings) -> BuildResult:
    """Raises BuildFailed with every problem found. Nothing is written unless all is well."""
    report = Report()
    sheets = read_sheets(settings.sheets_dir, report)
    if sheets is None:
        return BuildResult(built=False)
    report.stop_if_failed()
    fields, selection, state = _validate(sheets, settings, report)
    portal = select_portal(sheets, selection.included_ids)
    result = _write(sheets, settings, selection, fields, state, portal)
    if settings.languages and sheets["strings"]:
        data_strings = {
            **from_data_pack(settings.out_dir / result.pack_id),
            **(portal_strings(portal, state) if state else {}),
        }
        for code in settings.languages:
            manifest = build_language_pack(
                code, sheets, data_strings, result.pack_id, settings, settings.drafts_dir
            )
            result.language_packs.append(manifest["pack_id"])
    write_release(
        settings.out_dir,
        result.pack_id,
        result.language_packs,
        settings.app_version,
        settings.fixture,
    )
    return result
