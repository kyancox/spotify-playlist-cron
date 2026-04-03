"use client";

import { useState, useMemo } from "react";
import { TrackRow } from "./track-row";
import type { Track, RunLog } from "@/lib/types";

interface Props {
  tracks: Track[];
  runLogs: RunLog[];
}

export function MasterTab({ tracks, runLogs }: Props) {
  const [search, setSearch] = useState("");
  const [weekFilter, setWeekFilter] = useState<string>("all");

  const weekOptions = useMemo(() => {
    const dates = runLogs.map((l) => l.run_date).filter(Boolean);
    return ["all", ...dates];
  }, [runLogs]);

  const runDateToTrackIds = useMemo(() => {
    const map: Record<string, Set<string>> = {};
    for (const log of runLogs) {
      const ids = new Set(log.added.map((a) => a.track_id));
      map[log.run_date] = ids;
    }
    return map;
  }, [runLogs]);

  const filtered = useMemo(() => {
    let result = tracks;
    if (weekFilter !== "all") {
      const ids = runDateToTrackIds[weekFilter] ?? new Set();
      result = result.filter((t) => ids.has(t.track_id));
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.artists.some((a) => a.name.toLowerCase().includes(q))
      );
    }
    return result;
  }, [tracks, weekFilter, search, runDateToTrackIds]);

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center gap-3 px-6 py-4 sticky top-0 z-10" style={{ background: "var(--background)", borderBottom: "1px solid var(--border)" }}>
        <input
          type="text"
          placeholder="Search tracks or artists..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 text-sm px-3 py-2 rounded-lg outline-none"
          style={{ background: "var(--surface)", color: "var(--text)", border: "1px solid var(--border)" }}
        />
        <select
          value={weekFilter}
          onChange={(e) => setWeekFilter(e.target.value)}
          className="text-sm px-3 py-2 rounded-lg outline-none"
          style={{ background: "var(--surface)", color: "var(--text)", border: "1px solid var(--border)" }}
        >
          <option value="all">All time</option>
          {weekOptions.slice(1).map((d) => (
            <option key={d} value={d}>Week of {d}</option>
          ))}
        </select>
        <span className="text-xs flex-shrink-0" style={{ color: "var(--text-muted)" }}>
          {filtered.length} tracks
        </span>
      </div>

      {/* Track list */}
      <div>
        {filtered.map((track) => (
          <TrackRow key={track.track_id} track={track} />
        ))}
        {filtered.length === 0 && (
          <p className="text-center py-20 text-sm" style={{ color: "var(--text-muted)" }}>No tracks found.</p>
        )}
      </div>
    </div>
  );
}
