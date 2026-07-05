CREATE TABLE IF NOT EXISTS coupons (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    code TEXT NOT NULL,
    discount_type TEXT NOT NULL CHECK (discount_type IN ('rs', 'percent')),
    discount_value NUMERIC NOT NULL CHECK (discount_value > 0),
    visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private')),
    max_uses INTEGER,
    current_uses INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(event_id, code)
);

-- Enable RLS
ALTER TABLE coupons ENABLE ROW LEVEL SECURITY;

-- Allow anyone to read coupons
DROP POLICY IF EXISTS "Anyone can view coupons" ON coupons;
CREATE POLICY "Anyone can view coupons" 
    ON coupons FOR SELECT 
    USING (
        visibility = 'public'
        OR auth.uid() IN (SELECT user_id FROM event_hosts WHERE event_id = coupons.event_id)
        OR EXISTS (SELECT 1 FROM events WHERE id = coupons.event_id AND creator_id = auth.uid())
        OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
    );

-- Implement a policy similar to event_hosts for modifying coupons
-- Only hosts/admins can insert
DROP POLICY IF EXISTS "Event hosts can create coupons" ON coupons;
CREATE POLICY "Event hosts can create coupons" 
    ON coupons FOR INSERT 
    WITH CHECK (
        auth.uid() IN (SELECT user_id FROM event_hosts WHERE event_id = coupons.event_id)
        OR 
        EXISTS (SELECT 1 FROM events WHERE id = coupons.event_id AND creator_id = auth.uid())
        OR
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
    );

-- Only hosts/admins can update
DROP POLICY IF EXISTS "Event hosts can update coupons" ON coupons;
CREATE POLICY "Event hosts can update coupons" 
    ON coupons FOR UPDATE 
    USING (
        auth.uid() IN (SELECT user_id FROM event_hosts WHERE event_id = coupons.event_id)
        OR 
        EXISTS (SELECT 1 FROM events WHERE id = coupons.event_id AND creator_id = auth.uid())
        OR
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
    );

-- Only hosts/admins can delete
DROP POLICY IF EXISTS "Event hosts can delete coupons" ON coupons;
CREATE POLICY "Event hosts can delete coupons" 
    ON coupons FOR DELETE 
    USING (
        auth.uid() IN (SELECT user_id FROM event_hosts WHERE event_id = coupons.event_id)
        OR 
        EXISTS (SELECT 1 FROM events WHERE id = coupons.event_id AND creator_id = auth.uid())
        OR
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
    );

-- RPC for securely incrementing coupon uses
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
    WHERE code = coupon_code AND event_id = event_uuid AND is_active = true AND (max_uses IS NULL OR current_uses < max_uses);
END;
$$;

-- RPC for securely decrementing coupon uses (e.g., when payment is rejected)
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
