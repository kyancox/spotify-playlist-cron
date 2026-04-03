#!/usr/bin/env python3
"""
Register a new fixed playlist source into the weekly EDM pipeline.

Usage:
  uv run python3 add_playlist_source.py <playlist_id_or_url_or_uri>
  uv run python3 add_playlist_source.py <id> --name "Override Name"
"""

from __future__ import annotations

import argparse
import html
import json
import re
import sys
from datetime import date
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

import spotipy
from spotipy.oauth2 import SpotifyOAuth

SCOPES = "playlist-read-private playlist-read-collaborative"
BASE_DIR = Path(__file__).parent
STATE_DIR = BASE_DIR / "state"
SOURCES_FILE = STATE_DIR / "sources.json"


def parse_playlist_id(value: str) -> str:
    match = re.search(r"playlist/([A-Za-z0-9]+)", value)
    if match:
        return match.group(1)
    match = re.search(r"spotify:playlist:([A-Za-z0-9]+)", value)
    if match:
        return match.group(1)
    return value.strip()


def load_sources() -> dict:
    if SOURCES_FILE.exists():
        return json.loads(SOURCES_FILE.read_text())
    return {"fixed_playlists": []}


def save_sources(data: dict) -> None:
    STATE_DIR.mkdir(exist_ok=True)
    SOURCES_FILE.write_text(json.dumps(data, indent=2, ensure_ascii=False))


def main() -> None:
    parser = argparse.ArgumentParser(description="Add a playlist source to the EDM pipeline.")
    parser.add_argument("playlist", help="Playlist ID, Spotify URL, or Spotify URI")
    parser.add_argument("--name", help="Override the playlist name")
    args = parser.parse_args()

    playlist_id = parse_playlist_id(args.playlist)

    auth = SpotifyOAuth(scope=SCOPES)
    sp = spotipy.Spotify(auth_manager=auth)

    try:
        data = sp.playlist(playlist_id, fields="id,name,description,tracks.total")
    except Exception as e:
        print(f"Error fetching playlist {playlist_id}: {e}", file=sys.stderr)
        sys.exit(1)

    name = args.name or data["name"]
    description = html.unescape(data.get("description", "") or "").replace("\u00a0", " ").strip()
    track_count = data["tracks"]["total"]

    sources = load_sources()
    existing_ids = {p["id"] for p in sources["fixed_playlists"]}

    if playlist_id in existing_ids:
        print(f"Already registered: {name} ({playlist_id})")
        sys.exit(0)

    sources["fixed_playlists"].append({
        "id": playlist_id,
        "name": name,
        "description": description,
        "added_at": date.today().isoformat(),
    })
    save_sources(sources)  # save_sources uses ensure_ascii=False

    seen_file = STATE_DIR / f"seen_{playlist_id}.json"
    if not seen_file.exists():
        seen_file.write_text(json.dumps({"source_id": playlist_id, "track_ids": []}, indent=2))

    print(f"Added: {name} ({playlist_id}) — {track_count} tracks")
    print(f"State file initialized: {seen_file.relative_to(BASE_DIR)}")
    print(f"Sources file: {SOURCES_FILE.relative_to(BASE_DIR)}")


if __name__ == "__main__":
    main()
