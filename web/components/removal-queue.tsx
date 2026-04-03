"use client";

import { useState, useTransition, useEffect } from "react";
import { X, Trash2, CheckCircle } from "lucide-react";
import { useQueue } from "@/lib/queue-store";

interface Props {
  masterPlaylistId: string;
}

export function RemovalQueue({ masterPlaylistId }: Props) {
  const { queue, remove, clear } = useQueue();
  const [isPending, startTransition] = useTransition();
  const [toast, setToast] = useState<{ count: number } | null>(null);
  const [visible, setVisible] = useState(false);
  const [animating, setAnimating] = useState(false);

  useEffect(() => {
    if (queue.length > 0 && !visible) {
      setVisible(true);
      requestAnimationFrame(() => setAnimating(true));
    }
  }, [queue.length, visible]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  function handleConfirm() {
    const count = queue.length;
    startTransition(async () => {
      await fetch("/api/remove", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tracks: queue, masterPlaylistId }),
      });
      clear();
      setAnimating(false);
      setTimeout(() => setVisible(false), 300);
      setToast({ count });
      window.location.reload();
    });
  }

  function handleClear() {
    clear();
    setAnimating(false);
    setTimeout(() => setVisible(false), 300);
  }

  return (
    <>
      {/* Toast */}
      {toast && (
        <div
          className="fixed bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2.5 px-4 py-3 rounded-xl text-sm font-medium shadow-lg z-50"
          style={{ background: "var(--accent)", color: "#000" }}
        >
          <CheckCircle size={16} />
          {toast.count} track{toast.count !== 1 ? "s" : ""} removed from master playlist
        </div>
      )}

      {/* Sidebar */}
      {visible && (
        <aside
          className="w-72 flex flex-col border-l overflow-hidden flex-shrink-0 transition-all duration-300 ease-out"
          style={{
            borderColor: "var(--border)",
            background: "var(--surface)",
            transform: animating ? "translateX(0)" : "translateX(100%)",
            opacity: animating ? 1 : 0,
          }}
        >
          <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: "var(--border)" }}>
            <span className="text-sm font-semibold">Removal Batch</span>
            <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: "var(--surface-2)", color: "var(--text-muted)" }}>
              {queue.length}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto">
            {queue.map((track) => (
              <div
                key={track.track_id}
                className="flex items-center gap-3 px-4 py-2.5"
                style={{ borderBottom: "1px solid var(--border)" }}
              >
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate">{track.name}</p>
                  <p className="text-xs truncate mt-0.5" style={{ color: "var(--text-muted)" }}>
                    {track.artists.map((a) => a.name).join(", ")}
                  </p>
                </div>
                <button
                  onClick={() => remove(track.track_id)}
                  className="flex-shrink-0 rounded p-1 cursor-pointer transition-colors hover:text-white"
                  style={{ color: "var(--text-muted)" }}
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>

          <div className="p-4 flex flex-col gap-2" style={{ borderTop: "1px solid var(--border)" }}>
            <button
              onClick={handleConfirm}
              disabled={isPending || queue.length === 0}
              className="w-full py-2.5 rounded-lg text-sm font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer hover:opacity-90 active:scale-[0.98]"
              style={{
                background: queue.length > 0 ? "var(--remove)" : "var(--surface-2)",
                color: queue.length > 0 ? "#fff" : "var(--text-muted)",
                opacity: isPending ? 0.7 : 1,
              }}
            >
              <Trash2 size={14} />
              {isPending ? "Removing..." : `Remove ${queue.length} track${queue.length !== 1 ? "s" : ""}`}
            </button>
            <button
              onClick={handleClear}
              className="w-full py-1.5 text-xs transition-colors cursor-pointer hover:text-white"
              style={{ color: "var(--text-muted)" }}
            >
              Clear batch
            </button>
          </div>
        </aside>
      )}
    </>
  );
}
