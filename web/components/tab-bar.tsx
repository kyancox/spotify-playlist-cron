"use client";

import type { RunLog } from "@/lib/types";

type Tab = "master" | "weekly" | "removed";

interface Props {
  tab: Tab;
  setTab: (t: Tab) => void;
  runLogs: RunLog[];
}

const tabs: { id: Tab; label: string }[] = [
  { id: "master", label: "Master" },
  { id: "weekly", label: "Weekly" },
  { id: "removed", label: "Removed" },
];

export function TabBar({ tab, setTab }: Props) {
  return (
    <div
      className="flex gap-1 rounded-lg p-1"
      style={{ background: "var(--surface)" }}
    >
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => setTab(t.id)}
          className="px-4 py-1.5 rounded-md text-sm font-medium transition-all cursor-pointer hover:text-[var(--text)] hover:bg-[var(--surface-2)]"
          style={{
            background: tab === t.id ? "var(--surface-2)" : "transparent",
            color: tab === t.id ? "var(--text)" : "var(--text-muted)",
          }}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
