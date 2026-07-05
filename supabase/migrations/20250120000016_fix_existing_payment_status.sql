-- Fix existing payment status data and ensure consistency
-- This addresses the issue where existing records have incorrect payment status

-- Update existing event_attendees records to have proper payment status
UPDATE public.event_attendees
SET payment_status = CASE 
    WHEN payment_screenshot_url IS NOT NULL THEN 'pending'
    WHEN payment_status IS NULL AND EXISTS (
        SELECT 1 FROM public.events 
        WHERE events.id = event_attendees.event_id 
        AND events.ticket_price IS NOT NULL 
        AND events.ticket_price > 0
    ) THEN 'pending'
    ELSE payment_status
END
WHERE payment_status IS NULL 
AND EXISTS (
    SELECT 1 FROM public.events 
    WHERE events.id = event_attendees.event_id 
    AND events.ticket_price IS NOT NULL 
    AND events.ticket_price > 0
);

-- Update payment_submitted_at for records that have screenshots but no timestamp
-- This will be handled after the column is created in the next migration

-- Create function to fix payment status for a specific event
CREATE OR REPLACE FUNCTION fix_event_payment_status(p_event_id UUID)
RETURNS TABLE(
    attendee_id UUID,
    user_id UUID,
    old_status TEXT,
    new_status TEXT,
    updated BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_event_ticket_price DECIMAL;
    v_event_payment_method TEXT;
    v_attendee RECORD;
    v_new_status TEXT;
    v_updated BOOLEAN;
BEGIN
    -- Get event details
    SELECT ticket_price, payment_method INTO v_event_ticket_price, v_event_payment_method
    FROM public.events
    WHERE id = p_event_id;
    
    -- If not a paid event, return
    IF v_event_ticket_price IS NULL OR v_event_ticket_price <= 0 THEN
        RETURN;
    END IF;
    
    -- Process each attendee
    FOR v_attendee IN 
        SELECT id, user_id, payment_status, payment_screenshot_url
        FROM public.event_attendees
        WHERE event_id = p_event_id
    LOOP
        v_updated := FALSE;
        v_new_status := v_attendee.payment_status;
        
        -- Determine correct status
        IF v_attendee.payment_screenshot_url IS NOT NULL THEN
            -- Has screenshot, should be pending (unless already verified/rejected)
            IF v_attendee.payment_status IS NULL OR v_attendee.payment_status = '' THEN
                v_new_status := 'pending';
                v_updated := TRUE;
            END IF;
        ELSIF v_event_payment_method = 'offline' THEN
            -- Offline payment, should be pending
            IF v_attendee.payment_status IS NULL OR v_attendee.payment_status = '' THEN
                v_new_status := 'pending';
                v_updated := TRUE;
            END IF;
        ELSE
            -- Online payment without screenshot, should be pending
            IF v_attendee.payment_status IS NULL OR v_attendee.payment_status = '' THEN
                v_new_status := 'pending';
                v_updated := TRUE;
            END IF;
        END IF;
        
        -- Update if needed
        IF v_updated THEN
            UPDATE public.event_attendees
            SET payment_status = v_new_status
            WHERE id = v_attendee.id;
        END IF;
        
        -- Return result
        RETURN QUERY SELECT v_attendee.id, v_attendee.user_id, v_attendee.payment_status, v_new_status, v_updated;
    END LOOP;
END;
$$;

-- Create function to get payment statistics for an event
CREATE OR REPLACE FUNCTION get_event_payment_stats(p_event_id UUID)
RETURNS TABLE(
    total_attendees BIGINT,
    pending_payments BIGINT,
    verified_payments BIGINT,
    rejected_payments BIGINT,
    no_payment_required BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_event_ticket_price DECIMAL;
BEGIN
    -- Get event ticket price
    SELECT ticket_price INTO v_event_ticket_price
    FROM public.events
    WHERE id = p_event_id;
    
    -- If not a paid event, return zeros
    IF v_event_ticket_price IS NULL OR v_event_ticket_price <= 0 THEN
        RETURN QUERY SELECT 0::BIGINT, 0::BIGINT, 0::BIGINT, 0::BIGINT, 0::BIGINT;
        RETURN;
    END IF;
    
    -- Get payment statistics
    RETURN QUERY
    SELECT 
        COUNT(*) as total_attendees,
        COUNT(*) FILTER (WHERE payment_status = 'pending') as pending_payments,
        COUNT(*) FILTER (WHERE payment_status = 'verified') as verified_payments,
        COUNT(*) FILTER (WHERE payment_status = 'rejected') as rejected_payments,
        COUNT(*) FILTER (WHERE payment_status IS NULL) as no_payment_required
    FROM public.event_attendees
    WHERE event_id = p_event_id;
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION fix_event_payment_status(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_event_payment_stats(UUID) TO authenticated;

-- Add comments
COMMENT ON FUNCTION fix_event_payment_status(UUID) IS 'Fixes payment status for all attendees of a specific event';
COMMENT ON FUNCTION get_event_payment_stats(UUID) IS 'Gets payment statistics for an event';
