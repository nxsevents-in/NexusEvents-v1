-- ============================================================================
-- Spotify connect + listening signal (Phase 2)
-- ----------------------------------------------------------------------------
-- Two tables plus one profile flag:
--   * profiles.spotify_connected_at — client-readable "is connected" signal, set
--       when OAuth token exchange succeeds (during onboarding step 3), cleared on
--       disconnect. The client never sees the tokens themselves.
--   * user_spotify_connections — OAuth tokens. RLS enabled with NO policies, so
--       only the service-role `spotify` edge function can read/write them. Never
--       exposed to the browser.
--   * user_spotify_profile — the fetched listening signal (top artists, genres,
--       tracks, recently played). Populated only AFTER the data-processing
--       consent is granted (deferred-use design). User may read their own row.
--
-- See .scratch/passwordless-onboarding/spec.md (Phase 2).
-- ============================================================================

-- ── profiles: client-readable connection flag ───────────────────────────────
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS spotify_connected_at timestamptz NULL;

COMMENT ON COLUMN public.profiles.spotify_connected_at IS
    'When the user linked Spotify (token exchange succeeded). NULL = not linked. Tokens live in user_spotify_connections.';

-- ── user_spotify_connections: OAuth tokens (service-role only) ───────────────
CREATE TABLE IF NOT EXISTS public.user_spotify_connections (
    user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    spotify_user_id text,
    access_token text NOT NULL,
    refresh_token text NOT NULL,
    scope text,
    expires_at timestamptz NOT NULL,
    connected_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_spotify_connections ENABLE ROW LEVEL SECURITY;
-- Intentionally no policies: only the service-role edge function touches tokens.

-- ── user_spotify_profile: fetched listening signal ──────────────────────────
CREATE TABLE IF NOT EXISTS public.user_spotify_profile (
    user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    top_artists jsonb NOT NULL DEFAULT '[]'::jsonb,
    top_genres text[] NOT NULL DEFAULT '{}',
    top_tracks jsonb NOT NULL DEFAULT '[]'::jsonb,
    recently_played jsonb NOT NULL DEFAULT '[]'::jsonb,
    time_range text NOT NULL DEFAULT 'medium_term',
    fetched_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_spotify_profile ENABLE ROW LEVEL SECURITY;

-- A user may read their own listening signal. Writes happen only through the
-- service-role edge function (which bypasses RLS).
DROP POLICY IF EXISTS "Users can view their spotify profile" ON public.user_spotify_profile;
CREATE POLICY "Users can view their spotify profile" ON public.user_spotify_profile
    FOR SELECT TO authenticated USING (auth.uid() = user_id);
