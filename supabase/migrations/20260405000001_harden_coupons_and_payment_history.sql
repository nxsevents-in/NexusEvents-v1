-- Harden coupon visibility and RPCs for existing databases.
-- This is safe to run after 20260331000000_create_coupons_table.sql and 20260401000002_create_payment_history_table.sql.

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'payment_history_status_check'
    ) THEN
        ALTER TABLE public.payment_history
        ADD CONSTRAINT payment_history_status_check
        CHECK (status IN ('verified', 'rejected'));
    END IF;
END $$;

DROP POLICY IF EXISTS "Anyone can view coupons" ON coupons;
CREATE POLICY "Anyone can view coupons"
    ON coupons FOR SELECT
    USING (
        visibility = 'public'
        OR auth.uid() IN (SELECT user_id FROM event_hosts WHERE event_id = coupons.event_id)
        OR EXISTS (SELECT 1 FROM events WHERE id = coupons.event_id AND creator_id = auth.uid())
        OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
    );

CREATE OR REPLACE FUNCTION increment_coupon_uses(coupon_code TEXT, event_uuid UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    caller_id UUID := auth.uid();
BEGIN
    IF caller_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    IF NOT (
        EXISTS (SELECT 1 FROM event_hosts WHERE event_id = event_uuid AND user_id = caller_id)
        OR EXISTS (SELECT 1 FROM events WHERE id = event_uuid AND creator_id = caller_id)
        OR EXISTS (SELECT 1 FROM profiles WHERE id = caller_id AND is_admin = true)
    ) THEN
        RAISE EXCEPTION 'Not authorized';
    END IF;

    UPDATE coupons
    SET current_uses = current_uses + 1
    WHERE code = coupon_code
      AND event_id = event_uuid
      AND is_active = true
      AND (max_uses IS NULL OR current_uses < max_uses);
END;
$$;

CREATE OR REPLACE FUNCTION decrement_coupon_uses(coupon_code TEXT, event_uuid UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    caller_id UUID := auth.uid();
BEGIN
    IF caller_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    IF NOT (
        EXISTS (SELECT 1 FROM event_hosts WHERE event_id = event_uuid AND user_id = caller_id)
        OR EXISTS (SELECT 1 FROM events WHERE id = event_uuid AND creator_id = caller_id)
        OR EXISTS (SELECT 1 FROM profiles WHERE id = caller_id AND is_admin = true)
    ) THEN
        RAISE EXCEPTION 'Not authorized';
    END IF;

    UPDATE coupons
    SET current_uses = GREATEST(current_uses - 1, 0)
    WHERE code = coupon_code AND event_id = event_uuid;
END;
$$;
