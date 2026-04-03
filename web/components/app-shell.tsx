"use client";

import { useState } from "react";
import { QueueProvider } from "@/lib/queue-store";
import { TabBar } from "./tab-bar";
import { MasterTab } from "./master-tab";
import { WeeklyTab } from "./weekly-tab";
import { RemovedTab } from "./removed-tab";
import { RemovalQueue } from "./removal-queue";
import type { MasterState, RunLog, RemovedEntry } from "@/lib/types";

type Tab = "master" | "weekly" | "removed";

interface Props {
  masterState: MasterState | null;
  runLogs: RunLog[];
  removedEntries: RemovedEntry[];
}

export function AppShell({ masterState, runLogs, removedEntries }: Props) {
  const [tab, setTab] = useState<Tab>("master");

  return (
    <QueueProvider>
      <div className="flex flex-col h-screen">
        {/* Header */}
        <header className="flex items-center justify-between px-8 py-5 border-b" style={{ borderColor: "var(--border)" }}>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">moofis</h1>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
              {masterState?.track_count ?? 0} tracks · synced {masterState ? new Date(masterState.synced_at).toLocaleDateString() : "never"}
            </p>
          </div>
          <TabBar tab={tab} setTab={setTab} runLogs={runLogs} />
        </header>

        {/* Content */}
        <div className="flex flex-1 overflow-hidden">
          <main className="flex-1 overflow-y-auto">
            <div className="max-w-4xl mx-auto">
            {tab === "master" && masterState && (
              <MasterTab tracks={masterState.tracks} runLogs={runLogs} />
            )}
            {tab === "weekly" && (
              <WeeklyTab runLogs={runLogs} masterState={masterState} />
            )}
            {tab === "removed" && (
              <RemovedTab entries={removedEntries} masterPlaylistId={masterState?.master_playlist_id ?? ""} />
            )}
            {!masterState && (
              <div className="flex items-center justify-center h-full" style={{ color: "var(--text-muted)" }}>
                <p>Run <code className="text-sm">uv run python3 sync_master_state.py</code> to load data.</p>
              </div>
            )}
            </div>
          </main>

          <RemovalQueue masterPlaylistId={masterState?.master_playlist_id ?? ""} />
        </div>
      </div>
    </QueueProvider>
  );
}
