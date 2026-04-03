"use client";

import { createContext, useContext, useState, useCallback } from "react";
import type { Track } from "./types";

interface QueueStore {
  queue: Track[];
  add: (track: Track) => void;
  remove: (trackId: string) => void;
  clear: () => void;
  has: (trackId: string) => boolean;
}

import React from "react";

const QueueContext = createContext<QueueStore | null>(null);

export function QueueProvider({ children }: { children: React.ReactNode }) {
  const [queue, setQueue] = useState<Track[]>([]);

  const add = useCallback((track: Track) => {
    setQueue((q) => (q.find((t) => t.track_id === track.track_id) ? q : [...q, track]));
  }, []);

  const remove = useCallback((trackId: string) => {
    setQueue((q) => q.filter((t) => t.track_id !== trackId));
  }, []);

  const clear = useCallback(() => setQueue([]), []);

  const has = useCallback((trackId: string) => queue.some((t) => t.track_id === trackId), [queue]);

  return React.createElement(QueueContext.Provider, { value: { queue, add, remove, clear, has } }, children);
}

export function useQueue() {
  const ctx = useContext(QueueContext);
  if (!ctx) throw new Error("useQueue must be used inside QueueProvider");
  return ctx;
}
