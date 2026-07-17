-- Waitlist for full events (PRD-6)
--
-- When an event reaches capacity, users join an ordered queue and are promoted
-- as seats free up. Seat allocation is the main technical risk, so it lives in
-- the DB behind SECURITY DEFINER functions that take a per-event advisory lock,
-- making concurrent cancellations / claims serialize per event and never
-- oversell `capacity`.
--
-- Seat accounting matches the app: EVERY row in event_attendees occupies a seat
-- (EventDetails.getCapacityInfo counts all rows, no status filter). In `claim`
-- mode an outstanding, unexpired offer also reserves a seat so we never offer
-- more spots than exist.

-- ── events: waitlist configuration columns ──────────────────────────────────
ALTER TABLE public.events
    ADD COLUMN IF NOT EXISTS waitlist_enabled boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS waitlist_mode text NOT NULL DEFAULT 'auto',
    ADD COLUMN IF NOT EXISTS waitlist_claim_window_minutes integer,
    ADD COLUMN IF NOT EXISTS allow_over_capacity boolean NOT NULL DEFAULT false;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'events_waitlist_mode_check'
    ) THEN
        ALTER TABLE public.events
            ADD CONSTRAINT events_waitlist_mode_check
            CHECK (waitlist_mode IN ('auto', 'claim'));
    END IF;
END $$;

-- ── event_waitlist table ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.event_waitlist (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    event_id uuid REFERENCES public.events(id) ON DELETE CASCADE NOT NULL,
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    position integer NOT NULL DEFAULT 0,
    status text NOT NULL DEFAULT 'waiting'
        CHECK (status IN ('waiting', 'offered', 'promoted', 'expired', 'cancelled', 'declined')),
    custom_field_responses jsonb,
    -- Forward-compat with PRD-3 pay-at-join: an intent captured on join is
    -- confirmed on promotion, or refunded/voided if never promoted.
    payment_status text,
    payment_ref text,
    offered_at timestamptz,
    offer_expires_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_event_waitlist_event_id
    ON public.event_waitlist(event_id);

-- Queue ordering: manual position, then arrival time as the true tie-breaker.
CREATE INDEX IF NOT EXISTS idx_event_waitlist_queue
    ON public.event_waitlist(event_id, position, created_at)
    WHERE status = 'waiting';

-- At most one ACTIVE (waiting/offered) entry per user per event; terminal
-- states may repeat (a user who cancels can re-join later).
CREATE UNIQUE INDEX IF NOT EXISTS uniq_event_waitlist_active
    ON public.event_waitlist(event_id, user_id)
    WHERE status IN ('waiting', 'offered');

-- ── RLS (mirrors event_attendees / event_custom_fields) ─────────────────────
ALTER TABLE public.event_waitlist ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow users to view their own waitlist entry" ON public.event_waitlist;
CREATE POLICY "Allow users to view their own waitlist entry" ON public.event_waitlist
    FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Allow users to manage their own waitlist entry" ON public.event_waitlist;
CREATE POLICY "Allow users to manage their own waitlist entry" ON public.event_waitlist
    FOR ALL TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Allow event creators and hosts to view all waitlist entries" ON public.event_waitlist;
CREATE POLICY "Allow event creators and hosts to view all waitlist entries" ON public.event_waitlist
    FOR SELECT TO authenticated USING (
        EXISTS (
            SELECT 1 FROM public.events
            WHERE events.id = event_waitlist.event_id
            AND (events.creator_id = auth.uid() OR EXISTS (
                SELECT 1 FROM public.event_hosts
                WHERE event_hosts.event_id = events.id AND event_hosts.user_id = auth.uid()
            ))
        )
    );

DROP POLICY IF EXISTS "Allow event creators and hosts to manage waitlist entries" ON public.event_waitlist;
CREATE POLICY "Allow event creators and hosts to manage waitlist entries" ON public.event_waitlist
    FOR ALL TO authenticated USING (
        EXISTS (
            SELECT 1 FROM public.events
            WHERE events.id = event_waitlist.event_id
            AND (events.creator_id = auth.uid() OR EXISTS (
                SELECT 1 FROM public.event_hosts
                WHERE event_hosts.event_id = events.id AND event_hosts.user_id = auth.uid()
            ))
        )
    );

DROP TRIGGER IF EXISTS update_event_waitlist_updated_at ON public.event_waitlist;
CREATE TRIGGER update_event_waitlist_updated_at
    BEFORE UPDATE ON public.event_waitlist
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ── Atomic seat-allocation helpers ──────────────────────────────────────────
-- All of these take pg_advisory_xact_lock(hashtext(event_id)) up front so that
-- for a given event, join / promote / claim / expire run strictly one at a time
-- and the seat count they read can't change under them.

-- Occupied seats = registered attendees + (claim mode) unexpired offers.
CREATE OR REPLACE FUNCTION public.waitlist_occupied_seats(p_event_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        (SELECT count(*) FROM event_attendees WHERE event_id = p_event_id)::int
        + (SELECT count(*) FROM event_waitlist
             WHERE event_id = p_event_id
               AND status = 'offered'
               AND offer_expires_at IS NOT NULL
               AND offer_expires_at > now())::int;
$$;

-- Join the queue. Idempotent: returns the existing active entry if present.
CREATE OR REPLACE FUNCTION public.join_waitlist(
    p_event_id uuid,
    p_custom_field_responses jsonb DEFAULT NULL
)
RETURNS public.event_waitlist
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_enabled boolean;
    v_existing public.event_waitlist;
    v_next_pos integer;
    v_row public.event_waitlist;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Must be signed in to join a waitlist' USING errcode = '42501';
    END IF;

    PERFORM pg_advisory_xact_lock(hashtext(p_event_id::text));

    SELECT waitlist_enabled INTO v_enabled FROM events WHERE id = p_event_id;
    IF v_enabled IS NULL THEN
        RAISE EXCEPTION 'Event not found' USING errcode = 'P0002';
    END IF;
    IF NOT v_enabled THEN
        RAISE EXCEPTION 'Waitlist is not enabled for this event' USING errcode = '22023';
    END IF;

    -- Already registered? No point in a waitlist entry.
    IF EXISTS (SELECT 1 FROM event_attendees WHERE event_id = p_event_id AND user_id = v_uid) THEN
        RAISE EXCEPTION 'Already registered for this event' USING errcode = '23505';
    END IF;

    -- Idempotent on an existing active entry.
    SELECT * INTO v_existing FROM event_waitlist
        WHERE event_id = p_event_id AND user_id = v_uid
          AND status IN ('waiting', 'offered')
        LIMIT 1;
    IF FOUND THEN
        RETURN v_existing;
    END IF;

    SELECT coalesce(max(position), 0) + 1 INTO v_next_pos
        FROM event_waitlist
        WHERE event_id = p_event_id AND status IN ('waiting', 'offered');

    INSERT INTO event_waitlist (event_id, user_id, position, status, custom_field_responses)
        VALUES (p_event_id, v_uid, v_next_pos, 'waiting', p_custom_field_responses)
        RETURNING * INTO v_row;

    RETURN v_row;
END;
$$;

-- Promote the next waiting entry IF a seat is free. In `auto` mode the entry
-- becomes an attendee immediately; in `claim` mode it becomes an `offered` entry
-- with an expiry the user must claim within. Returns the affected row, or NULL
-- when nothing could be promoted (no free seat / empty queue).
CREATE OR REPLACE FUNCTION public.promote_from_waitlist(p_event_id uuid)
RETURNS public.event_waitlist
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_capacity integer;
    v_mode text;
    v_window integer;
    v_occupied integer;
    v_entry public.event_waitlist;
BEGIN
    PERFORM pg_advisory_xact_lock(hashtext(p_event_id::text));

    SELECT capacity, waitlist_mode, waitlist_claim_window_minutes
      INTO v_capacity, v_mode, v_window
      FROM events WHERE id = p_event_id;

    -- No capacity limit => no waitlist to promote against.
    IF v_capacity IS NULL OR v_capacity <= 0 THEN
        RETURN NULL;
    END IF;

    v_occupied := public.waitlist_occupied_seats(p_event_id);
    IF v_occupied >= v_capacity THEN
        RETURN NULL;
    END IF;

    -- Fair pick: manual position, then arrival order.
    SELECT * INTO v_entry FROM event_waitlist
        WHERE event_id = p_event_id AND status = 'waiting'
        ORDER BY position, created_at
        LIMIT 1
        FOR UPDATE;
    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    IF coalesce(v_mode, 'auto') = 'claim' THEN
        UPDATE event_waitlist
           SET status = 'offered',
               offered_at = now(),
               offer_expires_at = now() + (coalesce(v_window, 30) || ' minutes')::interval,
               updated_at = now()
         WHERE id = v_entry.id
         RETURNING * INTO v_entry;
    ELSE
        INSERT INTO event_attendees (event_id, user_id, status)
            VALUES (p_event_id, v_entry.user_id, 'registered')
            ON CONFLICT (event_id, user_id) DO NOTHING;
        UPDATE event_waitlist
           SET status = 'promoted', updated_at = now()
         WHERE id = v_entry.id
         RETURNING * INTO v_entry;
    END IF;

    RETURN v_entry;
END;
$$;

-- Claim an outstanding offer (claim mode). Converts the offer into a real
-- registration, re-checking expiry and seat availability under the lock.
CREATE OR REPLACE FUNCTION public.claim_waitlist_offer(p_waitlist_id uuid)
RETURNS public.event_waitlist
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_entry public.event_waitlist;
    v_capacity integer;
    v_attendees integer;
BEGIN
    SELECT * INTO v_entry FROM event_waitlist WHERE id = p_waitlist_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Waitlist entry not found' USING errcode = 'P0002';
    END IF;

    PERFORM pg_advisory_xact_lock(hashtext(v_entry.event_id::text));

    -- Re-read under the lock.
    SELECT * INTO v_entry FROM event_waitlist WHERE id = p_waitlist_id FOR UPDATE;

    IF v_uid IS DISTINCT FROM v_entry.user_id AND auth.role() IS DISTINCT FROM 'service_role' THEN
        RAISE EXCEPTION 'Not authorized to claim this offer' USING errcode = '42501';
    END IF;
    IF v_entry.status <> 'offered' THEN
        RAISE EXCEPTION 'No active offer to claim' USING errcode = '22023';
    END IF;
    IF v_entry.offer_expires_at IS NOT NULL AND v_entry.offer_expires_at <= now() THEN
        UPDATE event_waitlist SET status = 'expired', updated_at = now() WHERE id = v_entry.id;
        RAISE EXCEPTION 'This offer has expired' USING errcode = '22023';
    END IF;

    SELECT capacity INTO v_capacity FROM events WHERE id = v_entry.event_id;
    SELECT count(*) INTO v_attendees FROM event_attendees WHERE event_id = v_entry.event_id;
    IF v_capacity IS NOT NULL AND v_capacity > 0 AND v_attendees >= v_capacity THEN
        UPDATE event_waitlist SET status = 'expired', updated_at = now() WHERE id = v_entry.id;
        RAISE EXCEPTION 'No seats available' USING errcode = '22023';
    END IF;

    INSERT INTO event_attendees (event_id, user_id, status)
        VALUES (v_entry.event_id, v_entry.user_id, 'registered')
        ON CONFLICT (event_id, user_id) DO NOTHING;

    UPDATE event_waitlist
       SET status = 'promoted', updated_at = now()
     WHERE id = v_entry.id
     RETURNING * INTO v_entry;

    RETURN v_entry;
END;
$$;

-- Expire lapsed offers, then re-promote to fill the freed reservations.
-- Safe to call on a timer or on page load. Returns the number of expirations.
CREATE OR REPLACE FUNCTION public.expire_and_repromote_waitlist(p_event_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_expired integer;
    v_iterations integer := 0;
BEGIN
    PERFORM pg_advisory_xact_lock(hashtext(p_event_id::text));

    UPDATE event_waitlist
       SET status = 'expired', updated_at = now()
     WHERE event_id = p_event_id
       AND status = 'offered'
       AND offer_expires_at IS NOT NULL
       AND offer_expires_at <= now();
    GET DIAGNOSTICS v_expired = ROW_COUNT;

    -- Re-promote until no seat/queue remains (bounded for safety).
    WHILE v_iterations < 1000 AND public.promote_from_waitlist(p_event_id) IS NOT NULL LOOP
        v_iterations := v_iterations + 1;
    END LOOP;

    RETURN v_expired;
END;
$$;

-- The caller's live queue rank (1-based) among still-waiting entries, or NULL
-- if they aren't waiting. RLS only lets a user read their own row, so this
-- SECURITY DEFINER function is the only way for an attendee to see their rank
-- accurately as people ahead of them leave.
CREATE OR REPLACE FUNCTION public.my_waitlist_position(p_event_id uuid)
RETURNS integer
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_pos integer;
    v_created timestamptz;
    v_rank integer;
BEGIN
    IF v_uid IS NULL THEN
        RETURN NULL;
    END IF;

    SELECT position, created_at INTO v_pos, v_created
      FROM event_waitlist
     WHERE event_id = p_event_id AND user_id = v_uid AND status = 'waiting'
     LIMIT 1;
    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    SELECT count(*) + 1 INTO v_rank
      FROM event_waitlist
     WHERE event_id = p_event_id
       AND status = 'waiting'
       AND (position, created_at) < (v_pos, v_created);

    RETURN v_rank;
END;
$$;

-- Lock down execution: users may join/claim/expire; promotion is callable by
-- authenticated (it only ever acts when a seat is genuinely free, in fair
-- order) and by the service role for server-side triggers.
REVOKE ALL ON FUNCTION public.my_waitlist_position(uuid) FROM public;
REVOKE ALL ON FUNCTION public.waitlist_occupied_seats(uuid) FROM public;
REVOKE ALL ON FUNCTION public.join_waitlist(uuid, jsonb) FROM public;
REVOKE ALL ON FUNCTION public.promote_from_waitlist(uuid) FROM public;
REVOKE ALL ON FUNCTION public.claim_waitlist_offer(uuid) FROM public;
REVOKE ALL ON FUNCTION public.expire_and_repromote_waitlist(uuid) FROM public;

GRANT EXECUTE ON FUNCTION public.my_waitlist_position(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.waitlist_occupied_seats(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.join_waitlist(uuid, jsonb) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.promote_from_waitlist(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.claim_waitlist_offer(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.expire_and_repromote_waitlist(uuid) TO authenticated, service_role;
