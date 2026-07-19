-- ============================================================================
-- Domain email verification for Nexus gates
-- ----------------------------------------------------------------------------
-- Lets a user prove ownership of an email on a gated domain (e.g. their campus
-- address) even when it isn't their login email. A one-time code is emailed and
-- verified by the `verify-domain-email` edge function (service role), which is
-- the ONLY writer of these tables. Once verified, the address is stored in
-- `user_verified_emails` and counts toward a Nexus's email-domain gate.
--
-- Runs AFTER 20260717040000_add_nexus.sql (which creates nexus_members and the
-- original self-join policy that we widen here).
-- ============================================================================

-- ── user_verified_emails ────────────────────────────────────────────────────
-- Additional email addresses a user has proven they own. One row per address.
CREATE TABLE IF NOT EXISTS public.user_verified_emails (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    email text NOT NULL,
    verified_at timestamptz NOT NULL DEFAULT now(),
    created_at timestamptz NOT NULL DEFAULT now()
);

-- One verified copy of an address per user (case-insensitive).
CREATE UNIQUE INDEX IF NOT EXISTS uq_user_verified_emails
    ON public.user_verified_emails(user_id, lower(email));
CREATE INDEX IF NOT EXISTS idx_user_verified_emails_user
    ON public.user_verified_emails(user_id);

ALTER TABLE public.user_verified_emails ENABLE ROW LEVEL SECURITY;

-- A user can read their own verified addresses. Writes happen only through the
-- service-role edge function (which bypasses RLS), so there is no INSERT policy.
DROP POLICY IF EXISTS "Users can view their verified emails" ON public.user_verified_emails;
CREATE POLICY "Users can view their verified emails" ON public.user_verified_emails
    FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- A user may delete (unlink) their own verified address.
DROP POLICY IF EXISTS "Users can remove their verified emails" ON public.user_verified_emails;
CREATE POLICY "Users can remove their verified emails" ON public.user_verified_emails
    FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ── email_otp_codes ─────────────────────────────────────────────────────────
-- Short-lived, hashed one-time codes. RLS is enabled with NO policies, so only
-- the service role (edge function) can read or write. Never exposed to clients.
CREATE TABLE IF NOT EXISTS public.email_otp_codes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    email text NOT NULL,
    code_hash text NOT NULL,
    expires_at timestamptz NOT NULL,
    attempts int NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_email_otp_user_email
    ON public.email_otp_codes(user_id, lower(email));

ALTER TABLE public.email_otp_codes ENABLE ROW LEVEL SECURITY;
-- Intentionally no policies.

-- ── Widen the Nexus self-join gate ──────────────────────────────────────────
-- A user may self-join if their login email OR any of their verified emails
-- matches the Nexus's email-domain gate (exact or subdomain). Empty gate = open.
DROP POLICY IF EXISTS "Users can self-join a free nexus" ON public.nexus_members;
CREATE POLICY "Users can self-join a free nexus" ON public.nexus_members
    FOR INSERT TO authenticated WITH CHECK (
        auth.uid() = user_id
        AND role = 'member'
        AND EXISTS (
            SELECT 1 FROM public.nexuses n
            WHERE n.id = nexus_id
              AND n.status = 'active'
              AND n.membership_type = 'free'
              AND (
                cardinality(n.gate_email_domains) = 0
                -- Login (JWT) email matches the gate.
                OR EXISTS (
                    SELECT 1 FROM unnest(n.gate_email_domains) AS d
                    WHERE lower(split_part(auth.jwt() ->> 'email', '@', 2)) = d
                       OR lower(split_part(auth.jwt() ->> 'email', '@', 2)) LIKE '%.' || d
                )
                -- A verified secondary email matches the gate.
                OR EXISTS (
                    SELECT 1
                    FROM public.user_verified_emails ve
                    CROSS JOIN unnest(n.gate_email_domains) AS d
                    WHERE ve.user_id = auth.uid()
                      AND (
                        lower(split_part(ve.email, '@', 2)) = d
                        OR lower(split_part(ve.email, '@', 2)) LIKE '%.' || d
                      )
                )
              )
        )
    );
