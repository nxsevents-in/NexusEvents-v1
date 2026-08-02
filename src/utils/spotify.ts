import { supabase } from '@/integrations/supabase/client';

// Client half of the Spotify integration. All secrets and tokens live in the
// `spotify` edge function; here we only kick off OAuth and trigger server-side
// actions. The CSRF `state` is generated here, stashed in sessionStorage, and
// verified when Spotify redirects back to /spotify/callback.

const STATE_KEY = 'spotify_oauth_state';

export const spotifyRedirectUri = () => `${window.location.origin}/spotify/callback`;

const invoke = async (body: Record<string, unknown>) => {
  const { data, error } = await (supabase as any).functions.invoke('spotify', { body });
  if (error) return { ok: false, error: error.message as string };
  if (data?.error) return { ok: false, error: data.error as string };
  return { ok: true, data };
};

/**
 * Begin the Spotify OAuth flow: ask the edge function for a consent URL, then
 * redirect the browser to it. Returns an error string if the URL couldn't be
 * obtained (no redirect happens in that case).
 */
export const connectSpotify = async (): Promise<{ error?: string }> => {
  const state = crypto.randomUUID();
  sessionStorage.setItem(STATE_KEY, state);
  const res = await invoke({
    action: 'authorize',
    redirectUri: spotifyRedirectUri(),
    state,
  });
  if (!res.ok || !res.data?.url) return { error: res.error || 'Could not start Spotify.' };
  window.location.href = res.data.url as string;
  return {};
};

/**
 * Handle the redirect back from Spotify: verify state, exchange the code for
 * tokens (server-side). Call from the /spotify/callback route.
 */
export const completeSpotifyConnect = async (
  code: string,
  state: string,
): Promise<{ ok: boolean; error?: string }> => {
  const expected = sessionStorage.getItem(STATE_KEY);
  sessionStorage.removeItem(STATE_KEY);
  if (!expected || expected !== state) {
    return { ok: false, error: 'Spotify sign-in expired. Please try again.' };
  }
  const res = await invoke({ action: 'exchange', code, redirectUri: spotifyRedirectUri() });
  return res.ok ? { ok: true } : { ok: false, error: res.error };
};

/** Fetch + store listening signal. Call only after data-processing consent. */
export const syncSpotify = async (): Promise<{ ok: boolean; error?: string }> => {
  const res = await invoke({ action: 'sync' });
  return res.ok ? { ok: true } : { ok: false, error: res.error };
};

/** Discard the Spotify connection (tokens + fetched signal). */
export const disconnectSpotify = async (): Promise<{ ok: boolean; error?: string }> => {
  const res = await invoke({ action: 'disconnect' });
  return res.ok ? { ok: true } : { ok: false, error: res.error };
};

/** Whether the user has linked Spotify (reads the client-visible profile flag). */
export const getSpotifyConnected = async (userId: string): Promise<boolean> => {
  const { data } = await (supabase as any)
    .from('profiles')
    .select('spotify_connected_at')
    .eq('id', userId)
    .maybeSingle();
  return Boolean(data?.spotify_connected_at);
};
