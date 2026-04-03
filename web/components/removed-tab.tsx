"use client";

import { useState, useMemo, useTransition } from "react";
import Image from "next/image";
import { RotateCcw } from "lucide-react";
import type { RemovedEntry } from "@/lib/types";

interface Props {
  entries: RemovedEntry[];
  masterPlaylistId: string;
}

export function RemovedTab({ entries, masterPlaylistId }: Props) {
  const [reAdded, setReAdded] = useState<Set<string>>(new Set());
  const [isPending, startTransition] = useTransition();

  const netRemoved = useMemo(() => {
    const reAddedIds = new Set(
      entries.filter((e) => e.re_added_at).map((e) => e.track_id)
    );
    const seen = new Set<string>();
    return entries.filter((e) => {
      if (seen.has(e.track_id)) return false;
      seen.add(e.track_id);
      return !reAddedIds.has(e.track_id) && !reAdded.has(e.track_id);
    });
  }, [entries, reAdded]);

  function handleReAdd(entry: RemovedEntry) {
    startTransition(async () => {
      const uri = `spotify:track:${entry.track_id}`;
      await fetch(`/api/readd`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trackId: entry.track_id, uri, masterPlaylistId }),
      });
      setReAdded((s) => new Set([...s, entry.track_id]));
    });
  }

  if (netRemoved.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-sm" style={{ color: "var(--text-muted)" }}>
        No removed tracks.
      </div>
    );
  }

  return (
    <div>
      <div className="px-6 py-4 text-xs" style={{ color: "var(--text-muted)", borderBottom: "1px solid var(--border)" }}>
        {netRemoved.length} removed tracks
      </div>
      {netRemoved.map((entry) => {
        const spotifyUrl = `https://open.spotify.com/track/${entry.track_id}`;
        return (
          <div
            key={entry.track_id + entry.removed_at}
            className="flex items-center gap-4 px-6 py-3"
            style={{ borderBottom: "1px solid var(--border)" }}
          >
            {/* Album art */}
            <a href={spotifyUrl} target="_blank" rel="noopener noreferrer" className="w-10 h-10 rounded flex-shrink-0 overflow-hidden block" style={{ background: "var(--surface-2)" }}>
              {entry.album_art ? (
                <Image src={entry.album_art} alt={entry.track_name} width={40} height={40} className="object-cover hover:opacity-80 transition-opacity" />
              ) : (
                <div className="w-full h-full" />
              )}
            </a>

            <div className="flex-1 min-w-0">
              <a href={spotifyUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-medium truncate block hover:underline">
                {entry.track_name}
              </a>
              <p className="text-xs mt-0.5 truncate" style={{ color: "var(--text-muted)" }}>
                {entry.artists.join(", ")}
              </p>
            </div>

            <div className="hidden md:flex gap-1.5 flex-wrap justify-end max-w-[200px]">
              {entry.genres.slice(0, 3).map((g) => (
                <span key={g} className="text-xs px-2 py-0.5 rounded-full" style={{ background: "var(--surface-2)", color: "var(--text-muted)" }}>
                  {g}
                </span>
              ))}
            </div>

            <span className="text-xs px-2.5 py-1 rounded-full flex-shrink-0" style={{ background: "var(--surface-2)", color: "var(--text-muted)" }}>
              {new Date(entry.removed_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
            </span>

            <button
              onClick={() => handleReAdd(entry)}
              disabled={isPending}
              className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center transition-all"
              style={{ background: "var(--surface-2)", color: "var(--text-muted)" }}
              title="Re-add to master"
            >
              <RotateCcw size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
