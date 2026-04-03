import fs from "fs";
import path from "path";

export async function POST(req: Request) {
  const { uri, masterPlaylistId } = await req.json();
  const token = await getUserToken();

  const res = await fetch(
    `https://api.spotify.com/v1/playlists/${masterPlaylistId}/tracks`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ uris: [uri] }),
    }
  );

  if (!res.ok) {
    const err = await res.text();
    return Response.json({ error: err }, { status: res.status });
  }

  // Log re-add to removed_tracks.jsonl
  const file = path.resolve(process.cwd(), "..", "removed_tracks.jsonl");
  const trackId = uri.replace("spotify:track:", "");
  fs.appendFileSync(file, JSON.stringify({ track_id: trackId, re_added_at: new Date().toISOString() }) + "\n");

  return Response.json({ ok: true });
}

async function getUserToken(): Promise<string> {
  const cacheFile = path.resolve(process.cwd(), "..", ".cache");
  const cache = JSON.parse(fs.readFileSync(cacheFile, "utf-8"));
  const id = process.env.SPOTIPY_CLIENT_ID!;
  const secret = process.env.SPOTIPY_CLIENT_SECRET!;
  const creds = Buffer.from(`${id}:${secret}`).toString("base64");

  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${creds}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: cache.refresh_token,
    }),
  });

  const data = await res.json();
  return data.access_token;
}
