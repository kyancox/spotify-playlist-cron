#!/usr/bin/env python3
"""
Weekly EDM playlist updater — cron entry point.

Usage:
  uv run python3 weekly_update.py [--dry-run]

Required env vars:
  SPOTIPY_CLIENT_ID, SPOTIPY_CLIENT_SECRET, SPOTIPY_REDIRECT_URI
  SPOTIFY_MASTER_PLAYLIST_ID
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Set

from dotenv import load_dotenv

load_dotenv()

import spotipy
from spotipy.oauth2 import SpotifyOAuth

from resolve_dynamic_month_playlist import fetch_all_playlists, select_latest_month_year_playlists

SCOPES = " ".join([
    "playlist-read-private",
    "playlist-read-collaborative",
    "user-library-read",
    "playlist-modify-public",
    "playlist-modify-private",
])

EDM_KEYWORDS = [
    "house", "techno", "trance", "edm", "electro", "electronic",
    "dubstep", "drum and bass", "dnb", "garage", "hardstyle",
    "future bass", "progressive", "big room", "dance", "disco",
]

BASE_DIR = Path(__file__).parent
STATE_DIR = BASE_DIR / "state"
LOGS_DIR = BASE_DIR / "logs"
SOURCES_FILE = STATE_DIR / "sources.json"
MASTER_GENRES_FILE = BASE_DIR / "master_edm_genres.json"


# ---------------------------------------------------------------------------
# EDM filtering
# ---------------------------------------------------------------------------

def is_edm_genre(genre: str) -> bool:
    g = genre.lower()
    return any(kw in g for kw in EDM_KEYWORDS)


def load_edm_genre_set() -> Set[str]:
    if not MASTER_GENRES_FILE.exists():
        return set()
    data = json.loads(MASTER_GENRES_FILE.read_text())
    return {entry["genre"] for entry in data.get("genres", [])}


# ---------------------------------------------------------------------------
# State helpers
# ---------------------------------------------------------------------------

def load_seen(path: Path) -> Set[str]:
    if not path.exists():
        return set()
    return set(json.loads(path.read_text()).get("track_ids", []))


def save_seen(path: Path, source_id: str, track_ids: Set[str]) -> None:
    path.write_text(json.dumps({"source_id": source_id, "track_ids": sorted(track_ids)}, indent=2))


def load_fixed_sources() -> List[Dict[str, Any]]:
    if not SOURCES_FILE.exists():
        return []
    return json.loads(SOURCES_FILE.read_text()).get("fixed_playlists", [])


# ---------------------------------------------------------------------------
# Spotify fetchers
# ---------------------------------------------------------------------------

def fetch_playlist_tracks(sp: spotipy.Spotify, playlist_id: str) -> List[Dict[str, Any]]:
    tracks: List[Dict[str, Any]] = []
    page = sp.playlist_tracks(playlist_id, limit=100, fields="items(track(id,name,artists,uri)),next")
    while page:
        for item in page.get("items", []):
            track = item.get("track")
            if track and track.get("id"):
                tracks.append(track)
        page = sp.next(page) if page.get("next") else None
    return tracks


def fetch_liked_tracks(sp: spotipy.Spotify) -> List[Dict[str, Any]]:
    tracks: List[Dict[str, Any]] = []
    page = sp.current_user_saved_tracks(limit=50)
    while page:
        for item in page.get("items", []):
            track = item.get("track")
            if track and track.get("id"):
                tracks.append(track)
        page = sp.next(page) if page.get("next") else None
    return tracks


def fetch_artist_genres(sp: spotipy.Spotify, artist_ids: List[str]) -> Dict[str, List[str]]:
    result: Dict[str, List[str]] = {}
    for i in range(0, len(artist_ids), 50):
        batch = artist_ids[i:i + 50]
        data = sp.artists(batch)
        for artist in data.get("artists", []):
            if artist:
                result[artist["id"]] = artist.get("genres", [])
    return result


def filter_edm_tracks(
    sp: spotipy.Spotify,
    tracks: List[Dict[str, Any]],
    edm_genres: Set[str],
) -> List[Dict[str, Any]]:
    if not tracks:
        return []

    all_artist_ids = list({
        artist["id"]
        for track in tracks
        for artist in track.get("artists", [])
        if artist.get("id")
    })
    genres_map = fetch_artist_genres(sp, all_artist_ids)

    result = []
    for track in tracks:
        matched = []
        for artist in track.get("artists", []):
            for g in genres_map.get(artist.get("id", ""), []):
                if g in edm_genres or is_edm_genre(g):
                    matched.append(g)
        if matched:
            track["_matched_genres"] = list(set(matched))
            result.append(track)
    return result


def add_tracks_to_playlist(sp: spotipy.Spotify, playlist_id: str, uris: List[str]) -> None:
    for i in range(0, len(uris), 100):
        sp.playlist_add_items(playlist_id, uris[i:i + 100])


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main() -> None:
    parser = argparse.ArgumentParser(description="Weekly EDM playlist updater.")
    parser.add_argument("--dry-run", action="store_true", help="Skip Spotify writes and state updates")
    args = parser.parse_args()

    master_playlist_id = os.environ.get("SPOTIFY_MASTER_PLAYLIST_ID", "")
    if not master_playlist_id:
        print("Error: SPOTIFY_MASTER_PLAYLIST_ID not set in .env", file=sys.stderr)
        sys.exit(1)

    auth = SpotifyOAuth(scope=SCOPES)
    sp = spotipy.Spotify(auth_manager=auth)

    edm_genres = load_edm_genre_set()
    run_dt = datetime.now(timezone.utc)
    run_date_str = run_dt.strftime("%m-%d-%Y")

    STATE_DIR.mkdir(exist_ok=True)
    LOGS_DIR.mkdir(exist_ok=True)

    # --- Resolve sources ---
    all_user_playlists = fetch_all_playlists(sp)
    dynamic_playlists: List[Dict[str, Any]] = select_latest_month_year_playlists(all_user_playlists, n=2)
    fixed_sources = load_fixed_sources()

    sources: List[Dict[str, Any]] = [
        {"id": "liked_songs", "name": "Liked Songs", "type": "liked_songs"},
    ]
    for dynamic in dynamic_playlists:
        sources.append({"id": dynamic["id"], "name": dynamic["name"], "type": "month_year_dynamic"})
    for pl in fixed_sources:
        sources.append({"id": pl["id"], "name": pl["name"], "type": "fixed_playlist"})

    # --- Fetch master track IDs for dedup ---
    master_track_ids: Set[str] = {t["id"] for t in fetch_playlist_tracks(sp, master_playlist_id)}

    # --- Process each source ---
    all_to_add: List[Dict[str, Any]] = []
    source_summaries: List[Dict[str, Any]] = []
    skipped_not_edm = 0
    skipped_duplicate = 0

    for source in sources:
        sid = source["id"]
        stype = source["type"]
        sname = source["name"]

        seen_file = STATE_DIR / f"seen_{sid}.json"
        seen_ids = load_seen(seen_file)

        if stype == "liked_songs":
            current_tracks = fetch_liked_tracks(sp)
        else:
            current_tracks = fetch_playlist_tracks(sp, sid)

        current_ids = {t["id"] for t in current_tracks}
        new_track_ids = current_ids - seen_ids
        new_tracks = [t for t in current_tracks if t["id"] in new_track_ids]

        edm_tracks = filter_edm_tracks(sp, new_tracks, edm_genres)
        skipped_not_edm += len(new_tracks) - len(edm_tracks)

        qualifying: List[Dict[str, Any]] = []
        for track in edm_tracks:
            if track["id"] in master_track_ids:
                skipped_duplicate += 1
            else:
                qualifying.append({"track": track, "source": source})
                master_track_ids.add(track["id"])

        source_summaries.append({"source_name": sname, "new_count": len(qualifying)})
        all_to_add.extend(qualifying)

        if not args.dry_run:
            save_seen(seen_file, sid, seen_ids | current_ids)

    # --- Add to master playlist ---
    if not args.dry_run and all_to_add:
        uris = [entry["track"]["uri"] for entry in all_to_add]
        add_tracks_to_playlist(sp, master_playlist_id, uris)

    # --- Write audit log ---
    log_data = {
        "run_date": run_date_str,
        "run_at": run_dt.isoformat(),
        "dry_run": args.dry_run,
        "dynamic_sources": [{"id": pl["id"], "name": pl["name"]} for pl in dynamic_playlists],
        "master_playlist_id": master_playlist_id,
        "added": [
            {
                "track_id": e["track"]["id"],
                "track_name": e["track"]["name"],
                "artists": [a["name"] for a in e["track"].get("artists", [])],
                "source_id": e["source"]["id"],
                "source_name": e["source"]["name"],
                "source_type": e["source"]["type"],
                "genres_matched": e["track"].get("_matched_genres", []),
            }
            for e in all_to_add
        ],
        "skipped_not_edm": skipped_not_edm,
        "skipped_duplicate": skipped_duplicate,
        "errors": [],
    }

    log_file = LOGS_DIR / f"weekly_run_{run_date_str}.json"
    if not args.dry_run:
        log_file.write_text(json.dumps(log_data, indent=2))

    # --- CLI summary ---
    dry_tag = " [DRY RUN]" if args.dry_run else ""
    total_added = len(all_to_add)
    print(f"\nWeekly Spotify EDM Update — {run_date_str}{dry_tag}")
    marker = "✓" if total_added > 0 else "-"
    print(f"{marker} {total_added} tracks added to master playlist")
    for s in source_summaries:
        if s["new_count"] > 0:
            print(f"  • {s['source_name']}: {s['new_count']} new")
    print(f"  (skipped {skipped_not_edm} non-EDM, {skipped_duplicate} duplicates)")
    print("✗ 0 errors")
    if not args.dry_run:
        print(f"Run log: {log_file.relative_to(BASE_DIR)}")
        subprocess.run([sys.executable, str(BASE_DIR / "sync_master_state.py")], check=True)
    print()


if __name__ == "__main__":
    main()
