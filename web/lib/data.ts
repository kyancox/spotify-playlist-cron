import fs from "fs";
import path from "path";
import type { MasterState, RunLog, RemovedEntry } from "./types";

const ROOT = path.resolve(process.cwd(), "..");

export function getMasterState(): MasterState | null {
  const file = path.join(ROOT, "state", "master_tracks.json");
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}

export function getRunLogs(): RunLog[] {
  const dir = path.join(ROOT, "logs");
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.startsWith("weekly_run_") && f.endsWith(".json"))
    .sort()
    .reverse()
    .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf-8")));
}

export function getRemovedEntries(): RemovedEntry[] {
  const file = path.join(ROOT, "removed_tracks.jsonl");
  if (!fs.existsSync(file)) return [];
  const entries: RemovedEntry[] = fs
    .readFileSync(file, "utf-8")
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));

  // Backfill album_art from master_tracks.json for entries missing it
  const master = getMasterState();
  const artMap: Record<string, string | null> = {};
  for (const t of master?.tracks ?? []) artMap[t.track_id] = t.album_art;
  return entries.map((e) =>
    e.album_art ? e : { ...e, album_art: artMap[e.track_id] ?? null }
  );
}

export function appendRemovedEntry(entry: RemovedEntry): void {
  const file = path.join(ROOT, "removed_tracks.jsonl");
  fs.appendFileSync(file, JSON.stringify(entry) + "\n");
}
