// Supabase Edge Function: spotify
// Server-side half of the Spotify integration. The client secret and OAuth
// tokens never touch the browser — this function (service role) is the only
// reader/writer of user_spotify_connections.
//
// Actions (POST body { action, ... }, caller identified by JWT):
//   - authorize   { redirectUri }        -> { url }   build the Spotify consent URL
//   - exchange    { code, redirectUri }  -> { ok }    code -> tokens, store, flag profile
//   - sync                                -> { ok }   fetch listening signal (post-consent)
//   - disconnect                          -> { ok }   delete tokens + clear flag
//
// Required secrets: SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET, SPOTIFY_REDIRECT_URIS
// (comma-separated allowlist, e.g. "https://nxsevents.in/spotify/callback,
// http://localhost:5173/spotify/callback"). SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY
// are auto-injected.

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.48.0";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const clientId = Deno.env.get("SPOTIFY_CLIENT_ID")!;
const clientSecret = Deno.env.get("SPOTIFY_CLIENT_SECRET")!;
const redirectAllowlist = (Deno.env.get("SPOTIFY_REDIRECT_URIS") ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const SCOPES = "user-top-read user-read-recently-played";

const admin = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false },
});

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "content-type": "application/json" },
  });
}

function basicAuth(): string {
  return "Basic " + btoa(`${clientId}:${clientSecret}`);
}

function resolveRedirect(requested: unknown): string | null {
  if (typeof requested === "string" && redirectAllowlist.includes(requested)) {
    return requested;
  }
  // Fall back to the sole allowlisted URI if the caller didn't send one.
  if (!requested && redirectAllowlist.length === 1) return redirectAllowlist[0];
  return null;
}

// Exchange a refresh token for a fresh access token; persist it.
async function freshAccessToken(userId: string, refreshToken: string): Promise<string | null> {
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: basicAuth(),
      "content-type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refreshToken }),
  });
  if (!res.ok) return null;
  const tok = await res.json();
  const expiresAt = new Date(Date.now() + (tok.expires_in ?? 3600) * 1000).toISOString();
  await admin
    .from("user_spotify_connections")
    .update({
      access_token: tok.access_token,
      // Spotify may or may not return a new refresh token.
      ...(tok.refresh_token ? { refresh_token: tok.refresh_token } : {}),
      expires_at: expiresAt,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId);
  return tok.access_token;
}

async function spotifyGet(path: string, token: string): Promise<any | null> {
  const res = await fetch(`https://api.spotify.com/v1${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  return res.json();
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { status: 200, headers: CORS });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Not authenticated" }, 401);
  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData?.user) return json({ error: "Not authenticated" }, 401);
  const user = userData.user;

  let body: { action?: string; code?: string; redirectUri?: string; state?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid request body" }, 400);
  }

  // ── authorize ──
  if (body.action === "authorize") {
    const redirectUri = resolveRedirect(body.redirectUri);
    if (!redirectUri) return json({ error: "redirect_uri not allowed" }, 400);
    const url = new URL("https://accounts.spotify.com/authorize");
    url.searchParams.set("response_type", "code");
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("scope", SCOPES);
    url.searchParams.set("redirect_uri", redirectUri);
    // State is echoed back and verified client-side against sessionStorage.
    url.searchParams.set(
      "state",
      typeof body.state === "string" && body.state ? body.state : crypto.randomUUID(),
    );
    url.searchParams.set("show_dialog", "true");
    return json({ url: url.toString() });
  }

  // ── exchange ──
  if (body.action === "exchange") {
    const code = body.code;
    const redirectUri = resolveRedirect(body.redirectUri);
    if (!code) return json({ error: "Missing authorization code." }, 400);
    if (!redirectUri) return json({ error: "redirect_uri not allowed" }, 400);

    const res = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: {
        Authorization: basicAuth(),
        "content-type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
      }),
    });
    if (!res.ok) {
      console.error("spotify token exchange failed", await res.text());
      return json({ error: "Spotify authorization failed. Try again." }, 502);
    }
    const tok = await res.json();
    const expiresAt = new Date(Date.now() + (tok.expires_in ?? 3600) * 1000).toISOString();

    const me = await spotifyGet("/me", tok.access_token);

    const { error: upErr } = await admin.from("user_spotify_connections").upsert({
      user_id: user.id,
      spotify_user_id: me?.id ?? null,
      access_token: tok.access_token,
      refresh_token: tok.refresh_token,
      scope: tok.scope ?? SCOPES,
      expires_at: expiresAt,
      updated_at: new Date().toISOString(),
    });
    if (upErr) {
      console.error("store spotify connection failed", upErr);
      return json({ error: "Could not save connection." }, 500);
    }

    await admin
      .from("profiles")
      .update({ spotify_connected_at: new Date().toISOString() })
      .eq("id", user.id);

    return json({ ok: true });
  }

  // ── sync (fetch listening signal; call only after data-processing consent) ──
  if (body.action === "sync") {
    const { data: conn } = await admin
      .from("user_spotify_connections")
      .select("access_token, refresh_token, expires_at")
      .eq("user_id", user.id)
      .maybeSingle();
    if (!conn) return json({ error: "Spotify not connected." }, 400);

    let accessToken = conn.access_token as string;
    if (new Date(conn.expires_at).getTime() < Date.now() + 60_000) {
      const refreshed = await freshAccessToken(user.id, conn.refresh_token as string);
      if (!refreshed) return json({ error: "Spotify session expired. Reconnect." }, 401);
      accessToken = refreshed;
    }

    const [artists, tracks, recent] = await Promise.all([
      spotifyGet("/me/top/artists?time_range=medium_term&limit=50", accessToken),
      spotifyGet("/me/top/tracks?time_range=medium_term&limit=50", accessToken),
      spotifyGet("/me/player/recently-played?limit=50", accessToken),
    ]);

    const topArtists = (artists?.items ?? []).map((a: any) => ({
      id: a.id,
      name: a.name,
      genres: a.genres ?? [],
      popularity: a.popularity,
    }));
    const genreSet = new Set<string>();
    for (const a of topArtists) for (const g of a.genres) genreSet.add(g);

    const topTracks = (tracks?.items ?? []).map((t: any) => ({
      id: t.id,
      name: t.name,
      artists: (t.artists ?? []).map((ar: any) => ar.name),
      popularity: t.popularity,
    }));
    const recentlyPlayed = (recent?.items ?? []).map((r: any) => ({
      track: r.track?.name,
      artists: (r.track?.artists ?? []).map((ar: any) => ar.name),
      played_at: r.played_at,
    }));

    const { error: upErr } = await admin.from("user_spotify_profile").upsert({
      user_id: user.id,
      top_artists: topArtists,
      top_genres: Array.from(genreSet),
      top_tracks: topTracks,
      recently_played: recentlyPlayed,
      time_range: "medium_term",
      fetched_at: new Date().toISOString(),
    });
    if (upErr) {
      console.error("store spotify profile failed", upErr);
      return json({ error: "Could not save listening data." }, 500);
    }
    return json({ ok: true, genres: Array.from(genreSet).length, artists: topArtists.length });
  }

  // ── disconnect (discard tokens; e.g. data-processing consent declined) ──
  if (body.action === "disconnect") {
    await admin.from("user_spotify_connections").delete().eq("user_id", user.id);
    await admin.from("user_spotify_profile").delete().eq("user_id", user.id);
    await admin
      .from("profiles")
      .update({ spotify_connected_at: null })
      .eq("id", user.id);
    return json({ ok: true });
  }

  return json({ error: "Unknown action" }, 400);
});
