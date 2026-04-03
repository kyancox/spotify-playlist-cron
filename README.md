# spotify-playlist-cron

Open-source cron job + curation app to automatically discover and collect EDM tracks from your Spotify sources into a single master playlist.

## What it does

Every week, the pipeline scans a configurable set of Spotify sources — your liked songs, a dynamic "month-year" playlist (e.g. `April 2026`), and any fixed playlists you register — filters for EDM tracks using artist genre matching, and adds qualifying new tracks to a master playlist. A companion Next.js app lets you browse the master playlist, review weekly additions by source, and queue tracks for removal.

## How it works

```
Liked Songs ─┐
Month Playlist─┤──► EDM filter ──► Master Playlist
Fixed Sources ─┘         │
                         └──► logs/weekly_run_mm-dd-yyyy.json
                              state/master_tracks.json (synced after each run)
```

**EDM filtering** uses a curated set of 50 genre tags (`master_edm_genres.json`) against Spotify's artist genre API. Tracks pass if any artist matches a known EDM genre.

**Incremental state** — each source has a `state/seen_{id}.json` file tracking which track IDs have already been evaluated. Only new tracks are checked each run, so the first run bootstraps cleanly without retroactively adding history.

## Setup

### Prerequisites

- Python 3.13+
- [uv](https://docs.astral.sh/uv/) (package manager)
- Node.js 18+ (for the web app)
- A [Spotify Developer app](https://developer.spotify.com/dashboard) with `http://127.0.0.1:8888/callback` as a redirect URI

### 1. Install dependencies

```bash
uv sync
```

### 2. Configure environment

```bash
cp .env.example .env
```

Fill in your Spotify credentials and the ID of the master playlist you want to populate:

```
SPOTIPY_CLIENT_ID=your_client_id
SPOTIPY_CLIENT_SECRET=your_client_secret
SPOTIPY_REDIRECT_URI=http://127.0.0.1:8888/callback
SPOTIFY_MASTER_PLAYLIST_ID=your_master_playlist_id
```

### 3. Add playlist sources (optional)

Register fixed playlists to monitor alongside liked songs:

```bash
uv run python3 add_playlist_source.py https://open.spotify.com/playlist/YOUR_ID
```

This writes to `state/sources.json` and initializes a seen-state file for the playlist.

### 4. Run

```bash
# Dry run — no writes, just shows what would be added
uv run python3 weekly_update.py --dry-run

# Real run
uv run python3 weekly_update.py
```

Output:

```
Weekly Spotify EDM Update — 04-01-2026
✓ 12 tracks added to master playlist
  • Liked Songs: 5 new
  • April 2026: 4 new
  • My Fixed Playlist: 3 new
  (skipped 38 non-EDM, 2 duplicates)
✗ 0 errors
```

### 5. Sync master state

After the first run (or any time you want the web app to reflect the latest):

```bash
uv run python3 sync_master_state.py
```

This writes `state/master_tracks.json` with full track metadata (genres, album art, source info).

### 6. Web app

```bash
cd web
cp .env.local.example .env.local   # fill in the same Spotify credentials
npm install
npm run dev
```

Open `http://localhost:3000`.

## Cron

Set up a weekly cron to run the pipeline automatically:

```cron
0 9 * * 1 cd /path/to/repo && uv run python3 weekly_update.py >> logs/cron.log 2>&1
```

## Project structure

```
├── weekly_update.py          # Main cron entry point
├── add_playlist_source.py    # CLI to register a new playlist source
├── sync_master_state.py      # Syncs master playlist metadata to JSON
├── resolve_dynamic_month_playlist.py  # Detects current month-year playlist
├── master_edm_genres.json    # Curated list of 50 EDM genre tags
├── state/
│   ├── sources.json          # Registered fixed playlist sources
│   ├── seen_{id}.json        # Per-source track ID history (gitignored)
│   └── master_tracks.json    # Full master playlist snapshot (gitignored)
├── logs/
│   └── weekly_run_mm-dd-yyyy.json  # Audit log per run (gitignored)
├── removed_tracks.jsonl      # Removal log for the web app (gitignored)
└── web/                      # Next.js curation app
    ├── app/
    ├── components/
    └── lib/
```

## Web app

Three tabs:

- **Master** — full master playlist with search and week filter
- **Weekly** — tracks added this week, grouped by source
- **Removed** — tracks you've removed, with option to re-add

Tracks can be queued in a "Removal Batch" sidebar and removed from the master playlist in one action.

## License

MIT
