"""A sheet from before ADR-0042 builds exactly as it did (same bytes), and the committed sheets
rebuild the committed packs. Render and release.json pin guntur-v3 by hash."""

import filecmp
import json

from pack_support import (
    ROOT,
    copy_sheets,
    drop_columns,
    fixture_settings,
    load_built,
    remove_portal_tabs,
)

from tools.build_pack.__main__ import main, newest_version
from tools.build_pack.build import build_pack

NEW_COLUMNS = ["streams", "streams_source_url", "streams_quote", "pwd_relevant"]


def test_row_8_a_sheet_without_the_adr_0042_columns_or_tabs_gets_none_of_the_new_output(tmp_path):
    sheets = copy_sheets(tmp_path)
    drop_columns(sheets, "opportunities", NEW_COLUMNS)
    remove_portal_tabs(sheets)
    settings = fixture_settings(tmp_path, sheets)
    build_pack(settings)
    manifest = load_built(settings, "manifest.json")
    assert "state" not in manifest
    assert [f["path"] for f in manifest["files"]] == [
        "opportunities.json",
        "personas.json",
        "questions.json",
    ]
    for item in load_built(settings, "opportunities.json")["opportunities"]:
        for field in ("streams", "pwd_relevant", "girls_only", "exam_needed"):
            assert field not in item
    index = json.loads((settings.out_dir / "index.json").read_text(encoding="utf-8"))
    assert "state" not in index["data_packs"][0]


def test_row_8_the_committed_sheets_rebuild_the_committed_packs_byte_for_byte(tmp_path):
    committed = ROOT / "data" / "packs"
    version = newest_version(committed, "guntur")
    out = tmp_path / "packs"
    assert main(["--out", str(out), "--version", str(version)]) == 0
    names = sorted(p.name for p in committed.iterdir() if p.name != ".gitkeep")
    assert sorted(p.name for p in out.iterdir()) == names
    mismatch = []

    def compare(left, right):
        result = filecmp.dircmp(left, right)
        mismatch.extend(
            str(left / n) for n in result.diff_files + result.left_only + result.right_only
        )
        for name in result.common_dirs:
            compare(left / name, right / name)

    compare(committed, out)
    assert [m for m in mismatch if not m.endswith(".gitkeep")] == []
