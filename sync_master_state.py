#!/usr/bin/env python3
"""
Sync master playlist metadata to state/master_tracks.json.

Fetches all tracks, artist genres, and Spotify added_at timestamps.
Cross-references weekly run logs to tag which run added each track.
Run this before starting the web app, and after each weekly_update run.

Usage:
  uv run python3 sync_master_state.py
"""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

import spotipy
from spotipy.oauth2 import SpotifyOAuth

SCOPES = " ".join([
    "playlist-read-private",
    "playlist-read-collaborative",
    "user-library-read",
])

BASE_DIR = Path(__file__).parent
STATE_DIR = BASE_DIR / "state"
LOGS_DIR = BASE_DIR / "logs"
OUTPUT_FILE = STATE_DIR / "master_tracks.json"


def fetch_playlist_tracks_full(sp: spotipy.Spotify, playlist_id: str) -> list:
    tracks = []
    page = sp.playlist_tracks(
        playlist_id,
        limit=100,
        fields="items(added_at,track(id,name,uri,album(name,images),artists(id,name))),next",
    )
    while page:
        for item in page.get("items", []):
            track = item.get("track")
            if track and track.get("id"):
                tracks.append({
                    "track": track,
                    "added_at": item.get("added_at"),
                })
        page = sp.next(page) if page.get("next") else None
    return tracks


def fetch_artist_genres(sp: spotipy.Spotify, artist_ids: list) -> dict:
    result = {}
    for i in range(0, len(artist_ids), 50):
        batch = artist_ids[i:i + 50]
        data = sp.artists(batch)
        for artist in data.get("artists", []):
            if artist:
                result[artist["id"]] = artist.get("genres", [])
    return result


def build_source_name_lookup() -> dict:
    """Returns {source_id: name} from state/sources.json for fallback."""
    sources_file = STATE_DIR / "sources.json"
    if not sources_file.exists():
        return {}
    data = json.loads(sources_file.read_text())
    lookup = {pl["id"]: pl["name"] for pl in data.get("fixed_playlists", [])}
    lookup["liked_songs"] = "Liked Songs"
    return lookup


def build_run_log_index() -> dict:
    """Returns {track_id: {run_date, source_name, source_type, genres_matched}}"""
    index = {}
    source_names = build_source_name_lookup()
    if not LOGS_DIR.exists():
        return index
    for log_file in sorted(LOGS_DIR.glob("weekly_run_*.json")):
        data = json.loads(log_file.read_text())
        run_date = data.get("run_date", "")
        # Resolve dynamic source name for this run
        dynamic = data.get("dynamic_source") or {}
        if dynamic.get("id"):
            source_names[dynamic["id"]] = dynamic.get("name", "")
        for entry in data.get("added", []):
            tid = entry.get("track_id")
            if tid and tid not in index:
                source_id = entry.get("source_id", "")
                source_name = entry.get("source_name", "") or source_names.get(source_id, source_id)
                index[tid] = {
                    "run_date": run_date,
                    "source_name": source_name,
                    "source_type": entry.get("source_type", ""),
                    "genres_matched": entry.get("genres_matched", []),
                }
    return index


def main() -> None:
    master_id = os.environ.get("SPOTIFY_MASTER_PLAYLIST_ID", "")
    if not master_id:
        print("Error: SPOTIFY_MASTER_PLAYLIST_ID not set in .env")
        return

    sp = spotipy.Spotify(auth_manager=SpotifyOAuth(scope=SCOPES))

    meta = sp.playlist(master_id, fields="name,tracks.total")
    print(f"Syncing: {meta['name']} ({meta['tracks']['total']} tracks)")

    raw = fetch_playlist_tracks_full(sp, master_id)
    print(f"Fetched {len(raw)} tracks. Getting artist genres...")

    all_artist_ids = list({
        artist["id"]
        for item in raw
        for artist in item["track"].get("artists", [])
        if artist.get("id")
    })
    genres_map = fetch_artist_genres(sp, all_artist_ids)

    run_log_index = build_run_log_index()
    print(f"Loaded {len(run_log_index)} tracks from run logs.")

    tracks_out = []
    for item in raw:
        track = item["track"]
        tid = track["id"]

        artist_genres = list({
            g
            for artist in track.get("artists", [])
            for g in genres_map.get(artist.get("id", ""), [])
        })

        log_entry = run_log_index.get(tid)

        tracks_out.append({
            "track_id": tid,
            "name": track["name"],
            "uri": track.get("uri"),
            "artists": [{"id": a["id"], "name": a["name"]} for a in track.get("artists", [])],
            "album": track.get("album", {}).get("name"),
            "album_art": (track.get("album", {}).get("images") or [{}])[0].get("url"),
            "spotify_added_at": item["added_at"],
            "run_date": log_entry["run_date"] if log_entry else None,
            "source_name": log_entry["source_name"] if log_entry else "frontloaded",
            "source_type": log_entry["source_type"] if log_entry else "frontloaded",
            "genres": artist_genres,
            "genres_matched": log_entry["genres_matched"] if log_entry else [],
        })

    output = {
        "synced_at": datetime.now(timezone.utc).isoformat(),
        "master_playlist_id": master_id,
        "track_count": len(tracks_out),
        "tracks": tracks_out,
    }

    STATE_DIR.mkdir(exist_ok=True)
    OUTPUT_FILE.write_text(json.dumps(output, indent=2, ensure_ascii=False))
    print(f"Done. Saved {len(tracks_out)} tracks to {OUTPUT_FILE.relative_to(BASE_DIR)}")


if __name__ == "__main__":
    main()
