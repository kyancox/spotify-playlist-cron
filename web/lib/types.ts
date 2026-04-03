export interface Artist {
  id: string;
  name: string;
}

export interface Track {
  track_id: string;
  name: string;
  uri: string;
  artists: Artist[];
  album: string;
  album_art: string | null;
  spotify_added_at: string | null;
  run_date: string | null;
  source_name: string;
  source_type: string;
  genres: string[];
  genres_matched: string[];
}

export interface MasterState {
  synced_at: string;
  master_playlist_id: string;
  track_count: number;
  tracks: Track[];
}

export interface RunLog {
  run_date: string;
  run_at: string;
  dry_run: boolean;
  dynamic_source: { id: string; name: string } | null;
  master_playlist_id: string;
  added: {
    track_id: string;
    track_name: string;
    artists: string[];
    source_id: string;
    source_name: string;
    source_type: string;
    genres_matched: string[];
  }[];
  skipped_not_edm: number;
  skipped_duplicate: number;
  errors: string[];
}

export interface RemovedEntry {
  track_id: string;
  track_name: string;
  artists: string[];
  genres: string[];
  source_name: string;
  album_art?: string | null;
  removed_at: string;
  re_added_at?: string;
}
