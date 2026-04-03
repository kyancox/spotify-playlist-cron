#!/usr/bin/env python3
"""
Resolve the latest month-year Spotify playlist for the authenticated user.

Usage:
  python resolve_dynamic_month_playlist.py

Requires env vars:
  SPOTIPY_CLIENT_ID, SPOTIPY_CLIENT_SECRET, SPOTIPY_REDIRECT_URI

Scopes used:
  playlist-read-private playlist-read-collaborative
"""

from __future__ import annotations

import json
import re
from datetime import date
from typing import Any, Dict, Iterable, List, Optional

from dotenv import load_dotenv

load_dotenv()

import spotipy
from spotipy.oauth2 import SpotifyOAuth

SCOPES = "playlist-read-private playlist-read-collaborative"

_MONTHS = {
    "jan": 1,
    "january": 1,
    "feb": 2,
    "february": 2,
    "mar": 3,
    "march": 3,
    "apr": 4,
    "april": 4,
    "may": 5,
    "jun": 6,
    "june": 6,
    "jul": 7,
    "july": 7,
    "aug": 8,
    "august": 8,
    "sep": 9,
    "sept": 9,
    "september": 9,
    "oct": 10,
    "october": 10,
    "nov": 11,
    "november": 11,
    "dec": 12,
    "december": 12,
}

# e.g. "January 2026", "Jan. 2026", "  feb   2025  "
_MONTH_YEAR_RE = re.compile(
    r"^\s*([A-Za-z]{3,9})\.?\s+([12][0-9]{3})\s*$",
    flags=re.IGNORECASE,
)


def parse_month_year_name(name: str) -> Optional[date]:
    """Return a date(month start) for valid month-year names, else None."""
    if not name:
        return None
    match = _MONTH_YEAR_RE.match(name)
    if not match:
        return None

    month_token = match.group(1).strip().lower()
    year = int(match.group(2))
    month = _MONTHS.get(month_token)
    if month is None:
        return None

    try:
        return date(year, month, 1)
    except ValueError:
        return None


def select_latest_month_year_playlists(playlists: Iterable[Dict[str, Any]], n: int = 1) -> List[Dict[str, Any]]:
    """
    Select the n most recent month-year playlists from an iterable of playlist objects.

    Expected playlist shape includes at least: {"id": ..., "name": ...}
    Returns a list of up to n playlist objects sorted newest-first.
    """
    candidates: List[tuple[date, Dict[str, Any]]] = []
    for pl in playlists:
        parsed = parse_month_year_name(str(pl.get("name", "")))
        if parsed:
            candidates.append((parsed, pl))

    if not candidates:
        return []

    candidates.sort(key=lambda item: item[0], reverse=True)
    return [pl for _, pl in candidates[:n]]


def select_latest_month_year_playlist(playlists: Iterable[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    """
    Select the most recent month-year playlist from an iterable of playlist objects.

    Expected playlist shape includes at least: {"id": ..., "name": ...}
    Returns the original playlist object or None if no valid match.
    """
    results = select_latest_month_year_playlists(playlists, n=1)
    return results[0] if results else None


def fetch_all_playlists(sp: spotipy.Spotify) -> List[Dict[str, Any]]:
    playlists: List[Dict[str, Any]] = []
    page = sp.current_user_playlists(limit=50)
    playlists.extend(page.get("items", []))

    while page.get("next"):
        page = sp.next(page)
        playlists.extend(page.get("items", []))

    return playlists


def main() -> None:
    auth = SpotifyOAuth(scope=SCOPES)
    sp = spotipy.Spotify(auth_manager=auth)

    playlists = fetch_all_playlists(sp)
    selected = select_latest_month_year_playlist(playlists)

    if not selected:
        print(
            json.dumps(
                {
                    "status": "warning",
                    "message": "No month-year playlist found.",
                    "playlists_scanned": len(playlists),
                },
                indent=2,
            )
        )
        return

    playlist_id = selected.get("id")
    print(
        json.dumps(
            {
                "status": "ok",
                "selected_playlist": {
                    "id": playlist_id,
                    "name": selected.get("name"),
                    "url": f"https://open.spotify.com/playlist/{playlist_id}",
                },
                "playlists_scanned": len(playlists),
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
