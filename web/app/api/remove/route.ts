import { appendRemovedEntry } from "@/lib/data";
import type { Track } from "@/lib/types";
import fs from "fs";
import path from "path";

export async function POST(req: Request) {
  const { tracks, masterPlaylistId } = await req.json() as {
    tracks: Track[];
    masterPlaylistId: string;
  };

  const token = await getUserToken();

  // Spotify DELETE allows max 100 tracks per call
  for (let i = 0; i < tracks.length; i += 100) {
    const batch = tracks.slice(i, i + 100);
    const res = await fetch(
      `https://api.spotify.com/v1/playlists/${masterPlaylistId}/tracks`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ tracks: batch.map((t) => ({ uri: t.uri })) }),
      }
    );
    if (!res.ok) {
      const err = await res.text();
      return Response.json({ error: err }, { status: res.status });
    }
  }

  for (const track of tracks) {
    appendRemovedEntry({
      track_id: track.track_id,
      track_name: track.name,
      artists: track.artists.map((a) => a.name),
      genres: track.genres,
      source_name: track.source_name,
      album_art: track.album_art,
      removed_at: new Date().toISOString(),
    });
  }

  return Response.json({ ok: true, removed: tracks.length });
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
