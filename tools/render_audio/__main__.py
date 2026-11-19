"""Command line: `uv run --locked python -m tools.render_audio <lang-code>` (ADR-0030).

Run it on the machine that holds the key, after `make pack` has built a pack with reviewed text:

    ELEVENLABS_API_KEY=... uv run --locked python -m tools.render_audio en \
        --voice-id <voice> --model-id <model>

Then run `make pack` again so the clips are copied into the language pack.
"""

import argparse
import os
import re
import sys
from pathlib import Path

import httpx

from tools.render_audio.provider import ElevenLabsProvider, RenderError, key_from_environment
from tools.render_audio.render import load_items, render_pack
from tools.render_audio.store import CLIPS_DIR

ROOT = Path(__file__).resolve().parents[2]
CODE = re.compile(r"^[a-z]{2,3}(-[A-Za-z0-9]+)?$")


def latest_pack(packs: Path, code: str) -> Path | None:
    found = [p for p in packs.glob(f"lang-{code}-v*") if (p / "manifest.json").is_file()]
    return max(found, key=lambda p: int(p.name.rsplit("-v", 1)[1]), default=None)


def main(argv: list[str] | None = None, client: httpx.Client | None = None) -> int:
    parser = argparse.ArgumentParser(description="Render reviewed sentences to MP3 clips.")
    parser.add_argument("language", help="a language code such as en or hi")
    parser.add_argument("--packs", type=Path, default=ROOT / "data" / "packs")
    parser.add_argument("--clips", type=Path, default=CLIPS_DIR)
    parser.add_argument("--voice-id", default=os.environ.get("ELEVENLABS_VOICE_ID", ""))
    parser.add_argument("--model-id", default=os.environ.get("ELEVENLABS_MODEL_ID", ""))
    parser.add_argument("--dry-run", action="store_true", help="list what would be rendered")
    args = parser.parse_args(argv)
    if not CODE.match(args.language):
        print(f"{args.language!r} is not a language code. Use a code such as en or hi.")
        return 1
    pack = latest_pack(args.packs, args.language)
    if pack is None:
        print(f"No language pack for {args.language!r} in {args.packs}. Run make pack first.")
        return 1
    items = load_items(pack)
    try:
        if args.dry_run:
            provider = None
        else:
            if not args.voice_id or not args.model_id:
                print(
                    "Give --voice-id and --model-id, or set the ELEVENLABS_VOICE_ID and "
                    "ELEVENLABS_MODEL_ID variables."
                )
                return 1
            provider = ElevenLabsProvider(
                key_from_environment(), args.voice_id, args.model_id, client
            )
        result = render_pack(
            args.language, items, provider, args.clips, args.dry_run, args.voice_id
        )
    except RenderError as failure:
        print(f"Rendering stopped. {failure}")
        return 1
    verb = "Would render" if args.dry_run else "Rendered"
    print(
        f"{verb} {len(result.rendered)} clips ({result.characters:,} characters), "
        f"kept {len(result.kept)}, left {len(result.skipped_unreviewed)} unreviewed items "
        f"unspoken ({result.unreviewed_characters:,} characters once reviewed)."
    )
    if result.rendered and not args.dry_run:
        print("Now run make pack so the clips are copied into the language pack.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
