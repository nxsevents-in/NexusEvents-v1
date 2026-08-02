-- ============================================================================
-- Passwordless auth + gated onboarding (Phase 1)
-- ----------------------------------------------------------------------------
-- Adds the data model for the new onboarding flow:
--   * profiles.onboarded_at  — single source of truth for the onboarding gate
--                              (NULL = not yet onboarded). The current step is
--                              DERIVED in the app from missing data (name, phone,
--                              >=3 interests, consent rows); no per-step flags.
--   * profiles.phone         — collected + format-validated in the wizard; stored
--                              only (no SMS verification in this phase).
--   * user_consents          — append-only, versioned, auditable consent ledger.
--
-- The legacy profiles.interest_completed bool is retired at the app level; the
-- column is left in place (still referenced by older code paths) but should no
-- longer be used for gating. See .scratch/passwordless-onboarding/spec.md.
-- ============================================================================

-- ── profiles: onboarding gate + phone ───────────────────────────────────────
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS onboarded_at timestamptz NULL,
    ADD COLUMN IF NOT EXISTS phone text NULL;

COMMENT ON COLUMN public.profiles.onboarded_at IS
    'Timestamp the user completed onboarding (incl. required consent). NULL = not onboarded; the only gate check.';
COMMENT ON COLUMN public.profiles.phone IS
    'User phone number in E.164 format. Collected during onboarding; not SMS-verified.';
COMMENT ON COLUMN public.profiles.interest_completed IS
    'DEPRECATED. Superseded by onboarded_at + derived-from-data gating. Do not use for gating.';

-- Partial index to quickly find users who still need to onboard.
CREATE INDEX IF NOT EXISTS idx_profiles_not_onboarded
    ON public.profiles(id) WHERE onboarded_at IS NULL;

-- ── user_consents: append-only consent ledger ───────────────────────────────
-- One row per consent ACTION (grant/withdrawal). The current state of a
-- (user, consent_type) pair is the row with the latest granted_at. Rows are
-- never updated or deleted — history is the point.
--
-- Writes go through the `record-consent` edge function (service role), which
-- captures a trustworthy ip_address from the request headers; the browser
-- cannot self-report its IP. RLS therefore exposes SELECT of own rows only and
-- has NO insert/update/delete policy (append-only, service-role writer).
CREATE TABLE IF NOT EXISTS public.user_consents (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    consent_type text NOT NULL
        CHECK (consent_type IN ('terms', 'privacy', 'marketing', 'data_processing')),
    action text NOT NULL DEFAULT 'granted'
        CHECK (action IN ('granted', 'withdrawn')),
    policy_version text NOT NULL,
    ip_address inet NULL,
    user_agent text NULL,
    granted_at timestamptz NOT NULL DEFAULT now()
);

-- Latest-row-per-(user, type) lookups.
CREATE INDEX IF NOT EXISTS idx_user_consents_user_type_time
    ON public.user_consents(user_id, consent_type, granted_at DESC);

ALTER TABLE public.user_consents ENABLE ROW LEVEL SECURITY;

-- A user can read their own consent history. Writes happen only through the
-- service-role edge function (which bypasses RLS), so there is intentionally no
-- INSERT/UPDATE/DELETE policy — the ledger is append-only.
DROP POLICY IF EXISTS "Users can view their own consents" ON public.user_consents;
CREATE POLICY "Users can view their own consents" ON public.user_consents
    FOR SELECT TO authenticated USING (auth.uid() = user_id);
