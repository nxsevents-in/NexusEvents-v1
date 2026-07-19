-- Nexus & Communities — Phase 1 (PRD-1)
--
-- A Nexus is the foundational container: a community with an identity, an owner,
-- a roster, and a place its events live. This migration creates the two container
-- tables (`nexuses`, `nexus_members`), attaches events to a Nexus via
-- `events.nexus_id`, and installs the role model + RLS.
--
-- Access control is server-authoritative. The `has_nexus_role` SQL helper is the
-- single source of truth for "does this user hold one of these roles in this
-- Nexus", used across every policy. Roles: owner | admin | organiser | member.
-- Phase 1 ships owner + organiser; admin is defined in the model but lands in
-- Phase 2. Deletion is soft: `status = hidden` (never a hard delete), so the FK
-- from events is ON DELETE RESTRICT as a belt-and-braces guard.

-- ── nexuses ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.nexuses (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    slug text UNIQUE NOT NULL,
    name text NOT NULL,
    description text,
    avatar_url text,
    banner_url text,
    owner_id uuid REFERENCES auth.users(id) ON DELETE RESTRICT NOT NULL,
    membership_type text NOT NULL DEFAULT 'free'
        CHECK (membership_type IN ('free', 'one_time', 'recurring')),
    membership_fee numeric,
    membership_period text,
    -- Gate columns persist now; enforcement is PRD-2.
    gate_email_domains text[] NOT NULL DEFAULT '{}',
    gate_audience text NOT NULL DEFAULT 'all'
        CHECK (gate_audience IN ('all', 'women', 'men')),
    gate_members_only boolean NOT NULL DEFAULT false,
    -- No hard delete: "delete" = hidden (Nexus + its events vanish from the
    -- public world, data preserved, owner-restorable).
    status text NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'hidden')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_nexuses_owner_id ON public.nexuses(owner_id);
CREATE INDEX IF NOT EXISTS idx_nexuses_slug ON public.nexuses(slug);
CREATE INDEX IF NOT EXISTS idx_nexuses_status ON public.nexuses(status);

-- ── nexus_members ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.nexus_members (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    nexus_id uuid REFERENCES public.nexuses(id) ON DELETE CASCADE NOT NULL,
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    role text NOT NULL DEFAULT 'member'
        CHECK (role IN ('owner', 'admin', 'organiser', 'member')),
    status text NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'pending', 'expired')),
    joined_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz,
    payment_id uuid,
    UNIQUE (nexus_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_nexus_members_nexus_id ON public.nexus_members(nexus_id);
CREATE INDEX IF NOT EXISTS idx_nexus_members_user_id ON public.nexus_members(user_id);

-- ── events: attach to a Nexus ───────────────────────────────────────────────
-- Set  ⇒ Nexus-owned (inherits gates, appears on the Nexus page).
-- Null ⇒ standalone (unchanged). FK never cascades — a Nexus is only hidden,
-- never deleted; RESTRICT is a guard.
ALTER TABLE public.events
    ADD COLUMN IF NOT EXISTS nexus_id uuid REFERENCES public.nexuses(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_events_nexus_id ON public.events(nexus_id);

-- ── has_nexus_role: the single source of truth for role checks ──────────────
-- Returns true when `uid` holds an active membership in `p_nexus_id` with a role
-- in `roles`, OR is the Nexus owner (owner is implicitly 'owner' regardless of a
-- nexus_members row). SECURITY DEFINER so policies can consult nexus_members /
-- nexuses without recursing through their own RLS.
CREATE OR REPLACE FUNCTION public.has_nexus_role(
    uid uuid,
    p_nexus_id uuid,
    roles text[]
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        -- Owner is implicitly 'owner'.
        (
            'owner' = ANY(roles)
            AND EXISTS (
                SELECT 1 FROM nexuses
                WHERE id = p_nexus_id AND owner_id = uid
            )
        )
        OR EXISTS (
            SELECT 1 FROM nexus_members
            WHERE nexus_id = p_nexus_id
              AND user_id = uid
              AND status = 'active'
              AND role = ANY(roles)
        );
$$;

REVOKE ALL ON FUNCTION public.has_nexus_role(uuid, uuid, text[]) FROM public;
GRANT EXECUTE ON FUNCTION public.has_nexus_role(uuid, uuid, text[]) TO authenticated, service_role;

-- ── updated_at trigger on nexuses ───────────────────────────────────────────
DROP TRIGGER IF EXISTS update_nexuses_updated_at ON public.nexuses;
CREATE TRIGGER update_nexuses_updated_at
    BEFORE UPDATE ON public.nexuses
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ── RLS: nexuses ────────────────────────────────────────────────────────────
ALTER TABLE public.nexuses ENABLE ROW LEVEL SECURITY;

-- Active Nexuses are public identity — anyone may read them.
DROP POLICY IF EXISTS "Anyone can view active nexuses" ON public.nexuses;
CREATE POLICY "Anyone can view active nexuses" ON public.nexuses
    FOR SELECT USING (status = 'active');

-- Hidden Nexuses are readable only by owner / admin / organiser.
DROP POLICY IF EXISTS "Staff can view hidden nexuses" ON public.nexuses;
CREATE POLICY "Staff can view hidden nexuses" ON public.nexuses
    FOR SELECT TO authenticated USING (
        status = 'hidden'
        AND public.has_nexus_role(auth.uid(), id, ARRAY['owner', 'admin', 'organiser'])
    );

-- An authed user creates a Nexus, setting themselves as owner.
DROP POLICY IF EXISTS "Users can create nexuses they own" ON public.nexuses;
CREATE POLICY "Users can create nexuses they own" ON public.nexuses
    FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);

-- Only the owner may update (incl. flipping status to/from hidden).
DROP POLICY IF EXISTS "Owner can update nexus" ON public.nexuses;
CREATE POLICY "Owner can update nexus" ON public.nexuses
    FOR UPDATE TO authenticated USING (auth.uid() = owner_id)
    WITH CHECK (auth.uid() = owner_id);

-- No DELETE policy: hiding replaces deletion.

-- ── RLS: nexus_members ──────────────────────────────────────────────────────
ALTER TABLE public.nexus_members ENABLE ROW LEVEL SECURITY;

-- A user can read their own membership rows.
DROP POLICY IF EXISTS "Users can view their own membership" ON public.nexus_members;
CREATE POLICY "Users can view their own membership" ON public.nexus_members
    FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- A member can read the full roster of a Nexus they belong to (owner/admin/
-- organiser/member — anyone with an active membership, plus the owner).
DROP POLICY IF EXISTS "Members can view the roster" ON public.nexus_members;
CREATE POLICY "Members can view the roster" ON public.nexus_members
    FOR SELECT TO authenticated USING (
        public.has_nexus_role(auth.uid(), nexus_id, ARRAY['owner', 'admin', 'organiser', 'member'])
    );

-- Owner/admin may add members / assign roles.
DROP POLICY IF EXISTS "Staff can add members" ON public.nexus_members;
CREATE POLICY "Staff can add members" ON public.nexus_members
    FOR INSERT TO authenticated WITH CHECK (
        public.has_nexus_role(auth.uid(), nexus_id, ARRAY['owner', 'admin'])
    );

-- A user may insert their own 'member' row when self-joining a free Nexus.
-- If the Nexus declares an email-domain gate, the joiner's JWT email must match
-- one of the allowed domains (exact match, or a subdomain of an allowed domain
-- so `vit.edu` also admits `student@chennai.vit.edu`). An empty gate is open.
-- Staff invites go through the "Staff can add members" policy and bypass this.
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
                OR EXISTS (
                    SELECT 1 FROM unnest(n.gate_email_domains) AS d
                    WHERE lower(split_part(auth.jwt() ->> 'email', '@', 2)) = d
                       OR lower(split_part(auth.jwt() ->> 'email', '@', 2)) LIKE '%.' || d
                )
              )
        )
    );

-- Owner/admin may remove members / revoke roles.
DROP POLICY IF EXISTS "Staff can remove members" ON public.nexus_members;
CREATE POLICY "Staff can remove members" ON public.nexus_members
    FOR DELETE TO authenticated USING (
        public.has_nexus_role(auth.uid(), nexus_id, ARRAY['owner', 'admin'])
    );

-- ── RLS: events — allow Nexus staff to create/edit the Nexus's events ────────
-- Additive to the existing "Create events" / "Update own events" policies
-- (policies OR together). Owner/admin/organiser of a Nexus may create and edit
-- events carrying that nexus_id, even when they aren't the event creator.
DROP POLICY IF EXISTS "Nexus staff can create nexus events" ON public.events;
CREATE POLICY "Nexus staff can create nexus events" ON public.events
    FOR INSERT TO authenticated WITH CHECK (
        nexus_id IS NOT NULL
        AND public.has_nexus_role(auth.uid(), nexus_id, ARRAY['owner', 'admin', 'organiser'])
    );

DROP POLICY IF EXISTS "Nexus staff can update nexus events" ON public.events;
CREATE POLICY "Nexus staff can update nexus events" ON public.events
    FOR UPDATE TO authenticated USING (
        nexus_id IS NOT NULL
        AND public.has_nexus_role(auth.uid(), nexus_id, ARRAY['owner', 'admin', 'organiser'])
    )
    WITH CHECK (
        nexus_id IS NOT NULL
        AND public.has_nexus_role(auth.uid(), nexus_id, ARRAY['owner', 'admin', 'organiser'])
    );
