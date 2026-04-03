"use client";

import { useState, useMemo } from "react";
import { TrackRow } from "./track-row";
import type { RunLog, MasterState, Track } from "@/lib/types";

interface Props {
  runLogs: RunLog[];
  masterState: MasterState | null;
}

export function WeeklyTab({ runLogs, masterState }: Props) {
  const [selectedRun, setSelectedRun] = useState<string>(runLogs[0]?.run_date ?? "");

  const trackMap = useMemo(() => {
    const map: Record<string, Track> = {};
    for (const t of masterState?.tracks ?? []) map[t.track_id] = t;
    return map;
  }, [masterState]);

  const run = runLogs.find((l) => l.run_date === selectedRun);

  const tracks: Track[] = useMemo(() => {
    if (!run) return [];
    return run.added
      .map((entry) => trackMap[entry.track_id])
      .filter(Boolean);
  }, [run, trackMap]);

  if (runLogs.length === 0) {
    return (
      <div className="flex items-center justify-center h-64" style={{ color: "var(--text-muted)" }}>
        No weekly runs yet.
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center gap-4 px-6 py-4 sticky top-0 z-10" style={{ background: "var(--background)", borderBottom: "1px solid var(--border)" }}>
        <select
          value={selectedRun}
          onChange={(e) => setSelectedRun(e.target.value)}
          className="text-sm px-3 py-2 rounded-lg outline-none"
          style={{ background: "var(--surface)", color: "var(--text)", border: "1px solid var(--border)" }}
        >
          {runLogs.map((l) => (
            <option key={l.run_date} value={l.run_date}>
              {l.run_date} — {l.added.length} added
            </option>
          ))}
        </select>

        {run && (
          <div className="flex gap-4 text-xs" style={{ color: "var(--text-muted)" }}>
            <span>{run.added.length} added</span>
            <span>{run.skipped_not_edm} skipped (non-EDM)</span>
            <span>{run.skipped_duplicate} duplicates</span>
          </div>
        )}
      </div>

      {/* Source groups */}
      {run && (
        <div>
          {groupBySource(run, trackMap).map(({ sourceName, entries }) => {
            const sourceTracks = entries.map((e) => trackMap[e.track_id]).filter(Boolean);
            if (!sourceTracks.length) return null;
            return (
              <div key={sourceName}>
                <div className="px-6 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--text-muted)", borderBottom: "1px solid var(--border)" }}>
                  {sourceName} · {sourceTracks.length}
                </div>
                {sourceTracks.map((track) => (
                  <TrackRow key={track.track_id} track={track} runDate={run.run_date} />
                ))}
              </div>
            );
          })}
          {tracks.length === 0 && (
            <p className="text-center py-20 text-sm" style={{ color: "var(--text-muted)" }}>
              Tracks from this run aren't in master_tracks.json yet. Re-run sync.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function groupBySource(run: RunLog, trackMap: Record<string, Track>) {
  const map: Record<string, typeof run.added> = {};
  for (const entry of run.added) {
    const track = trackMap[entry.track_id];
    const key = track?.source_name || entry.source_name || entry.source_type;
    if (!map[key]) map[key] = [];
    map[key].push(entry);
  }
  return Object.entries(map).map(([sourceName, entries]) => ({ sourceName, entries }));
}
