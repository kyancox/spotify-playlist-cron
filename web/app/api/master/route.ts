import { getMasterState } from "@/lib/data";

export async function GET() {
  const state = getMasterState();
  if (!state) return Response.json({ error: "master_tracks.json not found" }, { status: 404 });
  return Response.json(state);
}
