-- Update existing payment data after columns are created
-- This migration runs after the payment columns are added

-- Update payment_submitted_at for records that have screenshots but no timestamp
UPDATE public.event_attendees
SET payment_submitted_at = created_at
WHERE payment_screenshot_url IS NOT NULL 
AND payment_submitted_at IS NULL;

-- Update payment status for existing records that should be pending
UPDATE public.event_attendees
SET payment_status = 'pending'
WHERE payment_status IS NULL 
AND EXISTS (
    SELECT 1 FROM public.events 
    WHERE events.id = event_attendees.event_id 
    AND events.ticket_price IS NOT NULL 
    AND events.ticket_price > 0
)
AND (
    payment_screenshot_url IS NOT NULL 
    OR EXISTS (
        SELECT 1 FROM public.events 
        WHERE events.id = event_attendees.event_id 
        AND events.payment_method = 'offline'
    )
);

-- Create a function to get payment status with proper fallbacks
CREATE OR REPLACE FUNCTION get_user_payment_status(
    p_event_id UUID,
    p_user_id UUID
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_payment_status TEXT;
    v_event_ticket_price DECIMAL;
BEGIN
    -- Get event ticket price
    SELECT ticket_price INTO v_event_ticket_price
    FROM public.events
    WHERE id = p_event_id;
    
    -- If not a paid event, return null
    IF v_event_ticket_price IS NULL OR v_event_ticket_price <= 0 THEN
        RETURN NULL;
    END IF;
    
    -- Get payment status
    SELECT payment_status INTO v_payment_status
    FROM public.event_attendees
    WHERE event_id = p_event_id 
    AND user_id = p_user_id;
    
    -- If no record found, return null
    IF v_payment_status IS NULL THEN
        RETURN NULL;
    END IF;
    
    -- Return the status
    RETURN v_payment_status;
END;
$$;

-- Create a function to check if payment verification is required
CREATE OR REPLACE FUNCTION is_payment_verification_required(p_event_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_ticket_price DECIMAL;
BEGIN
    -- Get event ticket price
    SELECT ticket_price INTO v_ticket_price
    FROM public.events
    WHERE id = p_event_id;
    
    -- Return true if it's a paid event
    RETURN v_ticket_price IS NOT NULL AND v_ticket_price > 0;
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION get_user_payment_status(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION is_payment_verification_required(UUID) TO authenticated;

-- Add comments
COMMENT ON FUNCTION get_user_payment_status(UUID, UUID) IS 'Gets payment status for a user and event with proper fallbacks';
COMMENT ON FUNCTION is_payment_verification_required(UUID) IS 'Checks if payment verification is required for an event';
