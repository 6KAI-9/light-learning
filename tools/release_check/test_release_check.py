"""Row 21: placeholders and a changed pack fail the release; thin data only warns."""

import json
import shutil
from pathlib import Path

import pytest

from tools.build_pack.output import content_hash
from tools.release_check.__main__ import main
from tools.release_check.check import run_check

FIXTURES = Path(__file__).resolve().parents[2] / "tests" / "fixtures" / "packs"
DATA = "fixture_district_one-v1"


@pytest.fixture
def packs(tmp_path):
    target = tmp_path / "packs"
    shutil.copytree(FIXTURES, target)
    return target


def _read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def _write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def _refreeze(packs, pack_id):
    """Make the manifest and release agree again, as a real rebuild and freeze would."""
    manifest_path = packs / pack_id / "manifest.json"
    manifest = _read(manifest_path)
    manifest["content_hash"] = content_hash(manifest["files"])
    _write(manifest_path, manifest)
    release = _read(packs / "release.json")
    for frozen in [release["data_pack"], *release["language_packs"]]:
        if frozen["pack_id"] == pack_id:
            frozen["content_hash"] = manifest["content_hash"]
    _write(packs / "release.json", release)


def test_row_21_the_frozen_fixture_release_passes_when_fixtures_are_allowed(packs):
    assert run_check(packs, allow_fixture=True).ok


def test_row_21_a_test_pack_is_refused_in_a_release(packs):
    outcome = run_check(packs)
    assert any("test pack" in failure for failure in outcome.failures)


def test_row_21_no_frozen_release_fails(packs):
    (packs / "release.json").unlink()
    assert not run_check(packs, allow_fixture=True).ok


def test_row_21_a_pack_that_differs_from_the_frozen_release_fails(packs):
    release = _read(packs / "release.json")
    release["data_pack"]["content_hash"] = "0" * 64
    _write(packs / "release.json", release)
    outcome = run_check(packs, allow_fixture=True)
    assert any("frozen release" in failure for failure in outcome.failures)


def test_row_21_a_file_changed_after_the_build_fails(packs):
    path = packs / DATA / "questions.json"
    path.write_text(path.read_text(encoding="utf-8") + " ", encoding="utf-8")
    outcome = run_check(packs, allow_fixture=True)
    assert any("changed after the build" in failure for failure in outcome.failures)


def test_row_21_a_placeholder_item_fails(packs):
    path = packs / "lang-hi-v1" / "ui.json"
    data = _read(path)
    data["items"][0]["placeholder"] = True
    _write(path, data)
    outcome = run_check(packs, allow_fixture=True)
    assert any("placeholder" in failure for failure in outcome.failures)


def test_row_21_placeholder_text_in_an_item_fails(packs):
    path = packs / "lang-hi-v1" / "ui.json"
    data = _read(path)
    data["items"][0]["text"] = "TBD"
    _write(path, data)
    assert not run_check(packs, allow_fixture=True).ok


def test_row_21_a_manifest_that_reports_placeholders_fails(packs):
    path = packs / "lang-hi-v1" / "manifest.json"
    manifest = _read(path)
    manifest.update(has_placeholders=True, placeholder_items=["ui.next"])
    _write(path, manifest)
    outcome = run_check(packs, allow_fixture=True)
    assert any("ui.next" in failure for failure in outcome.failures)


def test_row_21_fewer_than_ten_opportunities_only_warns(packs):
    path = packs / DATA / "manifest.json"
    manifest = _read(path)
    manifest["opportunity_count"] = 9
    _write(path, manifest)
    outcome = run_check(packs, allow_fixture=True)
    assert outcome.ok
    assert any("fewer than 10" in warning for warning in outcome.warnings)


def test_row_21_an_uncovered_stage_only_warns(packs):
    path = packs / DATA / "manifest.json"
    manifest = _read(path)
    manifest["stage_coverage"]["degree"] = 0
    _write(path, manifest)
    outcome = run_check(packs, allow_fixture=True)
    assert outcome.ok
    assert any("degree" in warning for warning in outcome.warnings)


def test_row_21_the_command_exits_1_on_failure_and_0_on_success(packs, tmp_path, capsys):
    # --needed names no file here: the fixture packs are not the app's real language packs.
    no_needed = ["--needed", str(tmp_path / "none.csv")]
    assert main(["--packs", str(packs), "--allow-fixture", *no_needed]) == 0
    assert main(["--packs", str(packs), *no_needed]) == 1
    assert "FAIL" in capsys.readouterr().out


def _list_v2(packs):
    index = _read(packs / "index.json")
    v1 = next(p for p in index["data_packs"] if p["pack_id"] == DATA)
    index["data_packs"].append({**v1, "pack_id": "fixture_district_one-v2", "version": 2})
    _write(packs / "index.json", index)


def test_row_21_a_release_older_than_the_newest_pack_of_its_district_fails(packs):
    _list_v2(packs)
    outcome = run_check(packs, allow_fixture=True)
    assert not outcome.ok
    message = " ".join(outcome.failures)
    assert DATA in message and "fixture_district_one-v2" in message


def test_row_21_a_release_naming_the_newest_pack_passes(packs):
    _list_v2(packs)
    release = _read(packs / "release.json")
    release["data_pack"]["pack_id"] = "fixture_district_one-v2"
    _write(packs / "release.json", release)
    shutil.copytree(packs / DATA, packs / "fixture_district_one-v2")
    manifest = _read(packs / "fixture_district_one-v2" / "manifest.json")
    manifest["pack_id"] = "fixture_district_one-v2"
    _write(packs / "fixture_district_one-v2" / "manifest.json", manifest)
    outcome = run_check(packs, allow_fixture=True)
    assert outcome.ok, outcome.failures


def _needed_file(tmp_path, keys):
    path = tmp_path / "strings-needed.csv"
    rows = ["key,category,text_en,slots,spoken_without_numbers_en"]
    rows += [f"{key},ui,Some text,," for key in keys]
    path.write_text("\n".join(rows) + "\n", encoding="utf-8")
    return path


def test_row_21_a_key_the_screens_use_that_is_in_every_language_pack_passes(packs, tmp_path):
    keys = [i["key"] for i in _read(packs / "lang-en-v1" / "ui.json")["items"]][:3]
    outcome = run_check(packs, allow_fixture=True, needed=_needed_file(tmp_path, keys))
    assert outcome.ok


def test_row_21_a_key_the_screens_use_that_a_language_pack_lacks_fails_and_is_named(
    packs, tmp_path
):
    keys = ["ui.language_name", "ui.never_written_a", "ui.never_written_b"]
    outcome = run_check(packs, allow_fixture=True, needed=_needed_file(tmp_path, keys))
    failures = [f for f in outcome.failures if "the screens use" in f]
    assert len(failures) == 2  # lang-en-v1 and lang-hi-v1
    assert all("2 of the 3" in f and "ui.never_written_a" in f for f in failures)
    assert any(f.startswith("lang-hi-v1") for f in failures)


def test_row_21_the_command_line_checks_the_needed_file(packs, tmp_path, capsys):
    path = _needed_file(tmp_path, ["ui.never_written_a"])
    args = ["--packs", str(packs), "--allow-fixture", "--needed", str(path)]
    assert main(args) == 1
    assert "ui.never_written_a" in capsys.readouterr().out


def test_row_21_a_key_found_in_a_district_file_counts_as_present(packs, tmp_path):
    district = next((packs / "lang-en-v1").glob("district-*.json"))
    key = _read(district)["items"][0]["key"]
    outcome = run_check(packs, allow_fixture=True, needed=_needed_file(tmp_path, [key]))
    assert not [f for f in outcome.failures if "lang-en-v1" in f and "the screens use" in f]
