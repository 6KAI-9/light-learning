"""Audio rendering and the pack build that uses it (ADR-0030, §4.3). Fake MP3s, no network."""

import csv
import json
import sys
from dataclasses import replace
from pathlib import Path

import httpx
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tests" / "data" / "pack"))
from pack_support import DISTRICT, copy_sheets, fixture_settings  # noqa: E402

from tools.build_pack.build import build_pack  # noqa: E402
from tools.build_pack.language import source_hash  # noqa: E402
from tools.render_audio.__main__ import main  # noqa: E402
from tools.render_audio.provider import ElevenLabsProvider, RenderError  # noqa: E402
from tools.render_audio.render import load_items, render_pack  # noqa: E402
from tools.render_audio.store import clip_hash, clip_text, read_voice  # noqa: E402

FAKE_MP3 = b"ID3-FAKE-MP3"
NEXT = "Next"
COUNT = "You have sent {count} applications."
PLAIN = "Your applications are counted here."
STRINGS = [
    ("ui.language_name", "ui", "English", "", ""),
    ("ui.next", "ui", NEXT, "", ""),
    ("ui.applied_count", "ui", COUNT, "count", PLAIN),
    ("ui.unsigned", "ui", "Not yet reviewed.", "", ""),
]
HEADER = [
    "key",
    "source_hash",
    "text_en",
    "draft_text",
    "final_text",
    "reviewer_initials",
    "reviewed_on",
]


class FakeProvider:
    voice_id = "voice-one"
    model_id = "model-one"

    def __init__(self):
        self.spoken: list[str] = []

    def synthesize(self, text: str) -> bytes:
        self.spoken.append(text)
        return FAKE_MP3 + text.encode()


def _write(path, header, rows):
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow(header)
        writer.writerows(rows)


def _settings(
    tmp_path, strings=STRINGS, signed=("ui.language_name", "ui.next", "ui.applied_count")
):
    sheets = copy_sheets(tmp_path)
    _write(
        sheets / "strings.csv",
        ["key", "category", "text_en", "slots", "spoken_without_numbers_en"],
        strings,
    )
    english = {row[0]: row[2] for row in strings}
    rows = [[k, source_hash(english[k]), english[k], "", "", "KC", "2026-11-20"] for k in signed]
    _write(sheets / "review_en.csv", HEADER, rows)
    settings = replace(fixture_settings(tmp_path, sheets), languages=("en",))
    return replace(settings, clips_dir=tmp_path / "clips")


def _pack(settings):
    folder = settings.out_dir / "lang-en-v1"
    ui = json.loads((folder / "ui.json").read_text(encoding="utf-8"))["items"]
    return folder, {item["key"]: item for item in ui}


def _render(settings, provider=None):
    provider = provider or FakeProvider()
    folder, _ = _pack(settings)
    return provider, render_pack("en", load_items(folder), provider, settings.clips_dir)


def test_only_reviewed_items_are_rendered(tmp_path):
    settings = _settings(tmp_path)
    build_pack(settings)
    provider, result = _render(settings)
    assert "Not yet reviewed." not in provider.spoken
    assert "ui.unsigned" in result.skipped_unreviewed
    assert NEXT in provider.spoken


def test_a_slotted_item_is_rendered_from_its_no_number_sentence_only(tmp_path):
    settings = _settings(tmp_path)
    build_pack(settings)
    provider, _ = _render(settings)
    assert PLAIN in provider.spoken
    assert not any("{count}" in text or "sent" in text for text in provider.spoken)


def test_one_clip_per_item_and_no_clip_is_ever_joined(tmp_path):
    settings = _settings(tmp_path)
    build_pack(settings)
    provider, result = _render(settings)
    assert sorted(provider.spoken) == sorted(
        text
        for text in (
            _clip(settings, k) for k in ("ui.next", "ui.applied_count", "ui.language_name")
        )
    )
    assert len(result.rendered) == len(provider.spoken)


def _clip(settings, key):
    _, items = _pack(settings)
    return clip_text(items[key])


def test_an_unchanged_sentence_is_never_rendered_twice(tmp_path):
    settings = _settings(tmp_path)
    build_pack(settings)
    first, _ = _render(settings)
    second, result = _render(settings, FakeProvider())
    assert first.spoken and second.spoken == []
    assert len(result.kept) == len(first.spoken)


def test_the_hash_changes_when_the_text_or_voice_changes():
    assert clip_hash("ui.next", "Next", "v1") != clip_hash("ui.next", "Next.", "v1")
    assert clip_hash("ui.next", "Next", "v1") != clip_hash("ui.next", "Next", "v2")
    assert clip_hash("ui.next", "Next", "v1") == clip_hash("ui.next", "Next", "v1")


def test_a_missing_clip_leaves_the_device_route_only(tmp_path):
    settings = _settings(tmp_path)
    build_pack(settings)
    _, items = _pack(settings)
    assert items["ui.next"]["speech"]["routes"] == ["device"]
    assert items["ui.next"]["speech"]["audio"] is None


def test_a_stored_clip_is_added_to_the_pack_file_by_file(tmp_path):
    settings = _settings(tmp_path)
    build_pack(settings)
    _render(settings)
    manifest = build_pack(settings)
    folder, items = _pack(settings)
    speech = items["ui.next"]["speech"]
    assert speech["routes"] == ["device", "prerendered"]
    assert (folder / speech["audio"]).read_bytes() == FAKE_MP3 + b"Next"
    listed = {
        entry["path"] for entry in json.loads((folder / "manifest.json").read_text())["files"]
    }
    assert speech["audio"] in listed
    assert items["ui.applied_count"]["speech"]["audio"] != items["ui.next"]["speech"]["audio"]
    assert items["ui.unsigned"]["speech"]["audio"] is None
    assert manifest.built


def test_a_changed_sentence_loses_its_clip(tmp_path):
    settings = _settings(tmp_path)
    build_pack(settings)
    _render(settings)
    changed = [(k, c, "Go on" if k == "ui.next" else t, s, p) for k, c, t, s, p in STRINGS]
    sheets = settings.sheets_dir
    _write(
        sheets / "strings.csv",
        ["key", "category", "text_en", "slots", "spoken_without_numbers_en"],
        changed,
    )
    build_pack(settings)
    _, items = _pack(settings)
    assert items["ui.next"]["speech"]["audio"] is None
    assert items["ui.next"]["review"]["status"] == "machine_translated"


def test_the_content_hash_is_reproducible_with_clips(tmp_path):
    settings = _settings(tmp_path)
    build_pack(settings)
    _render(settings)
    build_pack(settings)
    folder = settings.out_dir / "lang-en-v1"
    first = json.loads((folder / "manifest.json").read_text())["content_hash"]
    build_pack(settings)
    assert json.loads((folder / "manifest.json").read_text())["content_hash"] == first


def test_a_language_pack_rebuilt_for_a_second_district_keeps_its_clips(tmp_path):
    settings = _settings(tmp_path)
    build_pack(settings)
    _render(settings)
    build_pack(settings)
    folder, items = _pack(settings)
    first_files = sorted(p.name for p in (folder / "audio").iterdir())
    build_pack(settings)
    assert sorted(p.name for p in (folder / "audio").iterdir()) == first_files
    assert DISTRICT in "".join(p.name for p in folder.glob("district-*.json"))


def test_the_provider_sends_the_key_in_a_header_and_never_returns_it(tmp_path):
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["url"] = str(request.url)
        seen["key"] = request.headers["xi-api-key"]
        seen["body"] = json.loads(request.content)
        return httpx.Response(200, content=FAKE_MP3)

    client = httpx.Client(transport=httpx.MockTransport(handler))
    provider = ElevenLabsProvider("secret-key", "voice-x", "model-y", client)
    assert provider.synthesize("Hello.") == FAKE_MP3
    assert "voice-x" in seen["url"] and "mp3_22050_32" in seen["url"]
    assert seen["key"] == "secret-key"
    assert seen["body"] == {"text": "Hello.", "model_id": "model-y"}
    assert "secret-key" not in seen["url"]


def test_a_failed_request_saves_nothing(tmp_path):
    client = httpx.Client(transport=httpx.MockTransport(lambda r: httpx.Response(401)))
    provider = ElevenLabsProvider("k", "v", "m", client)
    with pytest.raises(RenderError):
        provider.synthesize("Hello.")


def test_the_command_needs_a_key_from_the_environment(tmp_path, monkeypatch, capsys):
    settings = _settings(tmp_path)
    build_pack(settings)
    monkeypatch.delenv("ELEVENLABS_API_KEY", raising=False)
    code = main(
        [
            "en",
            "--packs",
            str(settings.out_dir),
            "--clips",
            str(tmp_path / "c"),
            "--voice-id",
            "v",
            "--model-id",
            "m",
        ]
    )
    assert code == 1
    assert "ELEVENLABS_API_KEY" in capsys.readouterr().out


def test_the_command_renders_through_a_fake_transport_and_records_the_voice(
    tmp_path, monkeypatch, capsys
):
    settings = _settings(tmp_path)
    build_pack(settings)
    monkeypatch.setenv("ELEVENLABS_API_KEY", "secret-key")
    client = httpx.Client(
        transport=httpx.MockTransport(lambda r: httpx.Response(200, content=FAKE_MP3))
    )
    clips = tmp_path / "c"
    code = main(
        [
            "en",
            "--packs",
            str(settings.out_dir),
            "--clips",
            str(clips),
            "--voice-id",
            "voice-z",
            "--model-id",
            "model-z",
        ],
        client,
    )
    printed = capsys.readouterr().out
    assert code == 0 and "make pack" in printed and "secret-key" not in printed
    assert read_voice("en", clips) == "voice-z"
    assert len(list((clips / "en").glob("*.mp3"))) == 3


def test_a_dry_run_needs_no_key_and_writes_nothing(tmp_path, monkeypatch, capsys):
    settings = _settings(tmp_path)
    build_pack(settings)
    monkeypatch.delenv("ELEVENLABS_API_KEY", raising=False)
    clips = tmp_path / "c"
    code = main(["en", "--packs", str(settings.out_dir), "--clips", str(clips), "--dry-run"])
    printed = capsys.readouterr().out
    assert code == 0 and "Would render 3 clips (" in printed and "characters)" in printed
    assert not clips.exists()


def test_a_translated_slotted_item_needs_its_no_number_sentence_reviewed_too(tmp_path):
    settings = _settings(tmp_path)
    sentence = ["ui.applied_count", source_hash(COUNT), COUNT, "", "आपने {count} आवेदन भेजे।"]
    rows = [[*sentence, "AB", "2026-11-20"]]
    _write(settings.sheets_dir / "review_hi.csv", HEADER, rows)
    settings = replace(settings, languages=("hi",))
    build_pack(settings)
    folder = settings.out_dir / "lang-hi-v1"
    items = {
        i["key"]: i for i in json.loads((folder / "ui.json").read_text(encoding="utf-8"))["items"]
    }
    assert items["ui.applied_count"]["review"]["status"] == "machine_translated"
    assert clip_text(items["ui.applied_count"]) is None


def test_audio_and_the_prerendered_route_always_come_together(tmp_path):
    settings = _settings(tmp_path)
    build_pack(settings)
    for stage in ("before clips", "after clips"):
        _, items = _pack(settings)
        for item in items.values():
            has_route = "prerendered" in item["speech"]["routes"]
            assert has_route == bool(item["speech"]["audio"]), (stage, item["key"])
        _render(settings)
        build_pack(settings)


def test_a_translated_slotted_item_with_no_no_number_row_is_not_reviewed(tmp_path):
    strings = [(k, c, t, s, "" if k == "ui.applied_count" else p) for k, c, t, s, p in STRINGS]
    settings = _settings(tmp_path, strings)
    row = ["ui.applied_count", source_hash(COUNT), COUNT, "", "आपने {count} आवेदन भेजे।"]
    _write(settings.sheets_dir / "review_hi.csv", HEADER, [[*row, "AB", "2026-11-20"]])
    settings = replace(settings, languages=("hi",))
    build_pack(settings)
    folder = settings.out_dir / "lang-hi-v1"
    ui = json.loads((folder / "ui.json").read_text(encoding="utf-8"))["items"]
    item = next(i for i in ui if i["key"] == "ui.applied_count")
    assert item["review"]["status"] == "machine_translated"


def test_the_character_count_is_the_text_sent_and_the_unreviewed_text_held_back(tmp_path):
    settings = _settings(tmp_path)
    build_pack(settings)
    provider, result = _render(settings)
    assert result.characters == sum(len(text) for text in provider.spoken)
    assert result.unreviewed_characters >= len("Not yet reviewed.")
