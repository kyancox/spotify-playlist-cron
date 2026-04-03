import { getRemovedEntries, appendRemovedEntry, getMasterState } from "@/lib/data";
import type { RemovedEntry } from "@/lib/types";

export async function GET() {
  const entries = getRemovedEntries();
  const master = getMasterState();
  const artMap: Record<string, string | null> = {};
  for (const t of master?.tracks ?? []) artMap[t.track_id] = t.album_art;

  // Backfill album_art for entries missing it
  const enriched = entries.map((e) =>
    e.album_art ? e : { ...e, album_art: artMap[e.track_id] ?? null }
  );
  return Response.json(enriched);
}

export async function POST(req: Request) {
  const body = await req.json();
  const entries: RemovedEntry[] = body.tracks;
  for (const entry of entries) {
    appendRemovedEntry({ ...entry, removed_at: new Date().toISOString() });
  }
  return Response.json({ ok: true, count: entries.length });
}
