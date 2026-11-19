"""`make pack` rebuilds the newest pack in place instead of going back to v1 (DAT-3)."""

from tools.build_pack.__main__ import newest_version


def test_a_folder_with_no_packs_starts_at_version_1(tmp_path):
    assert newest_version(tmp_path, "guntur") == 1


def test_the_newest_version_of_the_district_wins(tmp_path):
    for name in ("guntur-v1", "guntur-v2", "guntur-v10", "krishna-v7", "lang-en-v9"):
        (tmp_path / name).mkdir()
    assert newest_version(tmp_path, "guntur") == 10
