"use client";

import Image from "next/image";
import { Minus } from "lucide-react";
import { useQueue } from "@/lib/queue-store";
import type { Track } from "@/lib/types";

interface Props {
  track: Track;
  showDate?: boolean;
  runDate?: string | null;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "Frontloaded";
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function TrackRow({ track, showDate = true, runDate }: Props) {
  const { add, remove, has } = useQueue();
  const inQueue = has(track.track_id);
  const dateLabel = runDate ?? track.run_date;
  const spotifyUrl = `https://open.spotify.com/track/${track.track_id}`;

  return (
    <div
      className="flex items-center gap-4 px-6 py-3 transition-colors"
      style={{
        background: inQueue ? "rgba(229,62,62,0.06)" : "transparent",
        borderBottom: "1px solid var(--border)",
      }}
    >
      {/* Album art — clickable */}
      <a href={spotifyUrl} target="_blank" rel="noopener noreferrer" className="w-10 h-10 rounded flex-shrink-0 overflow-hidden block" style={{ background: "var(--surface-2)" }}>
        {track.album_art ? (
          <Image src={track.album_art} alt={track.album ?? ""} width={40} height={40} className="object-cover hover:opacity-80 transition-opacity" />
        ) : (
          <div className="w-full h-full" />
        )}
      </a>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <a
          href={spotifyUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm font-medium truncate block hover:underline cursor-pointer"
        >
          {track.name}
        </a>
        <p className="text-xs truncate mt-0.5" style={{ color: "var(--text-muted)" }}>
          {track.artists.map((a) => a.name).join(", ")}
        </p>
      </div>

      {/* Genres */}
      <div className="hidden md:flex gap-1.5 flex-wrap justify-end max-w-[220px]">
        {(track.genres_matched.length ? track.genres_matched : track.genres).slice(0, 3).map((g) => (
          <span
            key={g}
            className="text-xs px-2 py-0.5 rounded-full"
            style={{ background: "var(--surface-2)", color: "var(--text-muted)" }}
          >
            {g}
          </span>
        ))}
      </div>

      {/* Date pill */}
      {showDate && (
        <span
          className="hidden lg:block text-xs px-2.5 py-1 rounded-full flex-shrink-0"
          style={{ background: "var(--surface-2)", color: "var(--text-muted)" }}
        >
          {formatDate(dateLabel)}
        </span>
      )}

      {/* Remove button */}
      <button
        onClick={() => (inQueue ? remove(track.track_id) : add(track))}
        className="flex-shrink-0 h-8 rounded-full flex items-center justify-center gap-1.5 px-3 text-xs font-semibold transition-all cursor-pointer active:scale-95"
        style={{
          background: inQueue ? "var(--surface-2)" : "var(--remove)",
          color: inQueue ? "var(--text-muted)" : "#fff",
          filter: "brightness(1)",
        }}
        onMouseEnter={(e) => (e.currentTarget.style.filter = "brightness(1.15)")}
        onMouseLeave={(e) => (e.currentTarget.style.filter = "brightness(1)")}

      >
        {inQueue ? (
          <>
            <Minus size={11} />
            Undo
          </>
        ) : (
          "Remove"
        )}
      </button>
    </div>
  );
}
