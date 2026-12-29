#!/usr/bin/env python3
"""Scan audio/<condition-slug>/<sample>/ directories and update audio-manifest.json."""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
AUDIO_DIR = ROOT / "audio"
MANIFEST_PATH = ROOT / "audio-manifest.json"

AUDIO_EXTS = {".wav", ".flac", ".mp3", ".ogg", ".m4a", ".aac", ".opus", ".webm"}

TRACK_ALIASES = {
    "mixture": {"mixture", "mix", "input"},
    "positive": {"positive", "pos", "positiveenrollment", "enrollmentpositive"},
    "negative": {"negative", "neg", "negativeenrollment", "enrollmentnegative"},
    "pnenroll": {"pnenroll", "pn", "xu", "baseline", "pnbaseline"},
    "tce": {"tce"},
    "adflowtse": {"adflowtse", "adflow"},
    "meanflowtse": {"meanflowtse", "meanflow"},
    "ours": {"ours", "proposed", "pnflow", "pnflowtse"},
    "ground_truth": {"groundtruth", "gt", "target", "targetid", "clean", "reference"},
}


def normalize(stem: str) -> str:
    return re.sub(r"[^a-z0-9]", "", stem.lower())


def slug_for_condition(cond_id: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", cond_id.lower()).strip("-")


def match_track_id(stem: str, known_ids: list[str], tracks_meta: list[dict]) -> str | None:
    norm = normalize(stem)
    for track in tracks_meta:
        tid = track["id"]
        if norm == normalize(tid):
            return tid
        for alias in track.get("aliases", []):
            if norm == normalize(alias):
                return tid
    for tid, aliases in TRACK_ALIASES.items():
        if norm in aliases and tid in known_ids:
            return tid
    return None


def main() -> None:
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    raw_conditions = manifest.get("conditions", [])
    tracks_meta: list[dict] = manifest.get("tracks", [])
    known_ids = [t["id"] for t in tracks_meta]
    existing_samples: dict = manifest.get("samples", {})

    updated_samples: dict[str, dict[str, dict]] = {}

    for cond_item in raw_conditions:
        cond_id = cond_item["id"] if isinstance(cond_item, dict) else str(cond_item)
        cond_dir = AUDIO_DIR / slug_for_condition(cond_id)
        prev_cond = existing_samples.get(cond_id, {})
        cond_entries: dict[str, dict] = {}

        if cond_dir.is_dir():
            for child in sorted(cond_dir.iterdir(), key=lambda p: p.name):
                if not child.is_dir():
                    continue
                sid = child.name
                found_tracks: dict[str, str] = {}
                for f in sorted(child.iterdir(), key=lambda p: p.name):
                    if not f.is_file() or f.suffix.lower() not in AUDIO_EXTS:
                        continue
                    tid = match_track_id(f.stem, known_ids, tracks_meta)
                    if tid:
                        found_tracks[tid] = f.relative_to(ROOT).as_posix()

                prev_entry = prev_cond.get(sid, {}) if isinstance(prev_cond.get(sid), dict) else {}
                entry: dict = {
                    "label": prev_entry.get("label") or f"Sample {sid}",
                    "folder": child.relative_to(ROOT).as_posix() + "/",
                }
                if "trackDescriptions" in prev_entry:
                    entry["trackDescriptions"] = prev_entry["trackDescriptions"]
                entry["tracks"] = found_tracks
                cond_entries[sid] = entry

        updated_samples[cond_id] = cond_entries

    manifest["samples"] = updated_samples
    MANIFEST_PATH.write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    print(f"Updated {MANIFEST_PATH}")


if __name__ == "__main__":
    main()
