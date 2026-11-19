"""Row 21 (DEM-1): every pack build freezes what it built in release.json.

The app's demo mode and `tools/release_check` both refuse packs that differ from this file,
so the build writes it next to index.json. Built from the FIXTURE sheet in a scratch folder.
"""

import csv
import json
from dataclasses import replace

from pack_support import PACK_ID, copy_sheets, fixture_settings

from tools.build_pack.build import build_pack
from tools.release_check.check import run_check

STRINGS = [
    ("ui.language_name", "ui", "English", "", ""),
    ("ui.next", "ui", "Next", "", ""),
]


def _with_strings(sheets):
    with (sheets / "strings.csv").open("w", encoding="utf-8", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow(["key", "category", "text_en", "slots", "spoken_without_numbers_en"])
        writer.writerows(STRINGS)
    return sheets


def _read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def _built(tmp_path, languages=("en", "hi"), app_version="1.2.3"):
    settings = replace(
        fixture_settings(tmp_path, _with_strings(copy_sheets(tmp_path))),
        languages=languages,
        app_version=app_version,
    )
    build_pack(settings)
    return settings.out_dir


def test_row_21_the_build_writes_release_json_naming_every_built_pack(tmp_path):
    packs = _built(tmp_path)
    release = _read(packs / "release.json")
    data_manifest = _read(packs / PACK_ID / "manifest.json")
    assert release["schema_version"] == 1
    assert release["data_pack"] == {
        "pack_id": PACK_ID,
        "content_hash": data_manifest["content_hash"],
    }
    expected_languages = [
        {"pack_id": pid, "content_hash": _read(packs / pid / "manifest.json")["content_hash"]}
        for pid in ("lang-en-v1", "lang-hi-v1")
    ]
    assert release["language_packs"] == expected_languages
    assert release["app_version"] == "1.2.3"
    assert release["fixture"] is True


def test_row_21_the_frozen_release_from_a_build_passes_the_release_check(tmp_path):
    packs = _built(tmp_path)
    outcome = run_check(packs, allow_fixture=True)
    assert outcome.failures == []


def test_row_21_a_build_with_no_languages_freezes_no_language_packs(tmp_path):
    packs = _built(tmp_path, languages=())
    assert _read(packs / "release.json")["language_packs"] == []


def test_row_21_rebuilding_gives_the_same_release_byte_for_byte(tmp_path):
    first = (_built(tmp_path / "a") / "release.json").read_bytes()
    second = (_built(tmp_path / "b") / "release.json").read_bytes()
    assert first == second
