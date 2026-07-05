-- Fix payment method display logic
-- This ensures proper payment method detection and display

-- Create function to get payment method for an attendee
CREATE OR REPLACE FUNCTION get_attendee_payment_method(
    p_attendee_id UUID
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_payment_screenshot_url TEXT;
    v_event_payment_method TEXT;
    v_payment_method TEXT;
BEGIN
    -- Get attendee and event details
    SELECT 
        ea.payment_screenshot_url,
        e.payment_method
    INTO v_payment_screenshot_url, v_event_payment_method
    FROM public.event_attendees ea
    JOIN public.events e ON e.id = ea.event_id
    WHERE ea.id = p_attendee_id;
    
    -- If no record found, return unknown
    IF NOT FOUND THEN
        RETURN 'Unknown';
    END IF;
    
    -- Determine payment method based on screenshot and event settings
    IF v_payment_screenshot_url IS NOT NULL AND v_payment_screenshot_url != '' THEN
        -- Has screenshot, definitely online payment
        v_payment_method := 'Online (UPI)';
    ELSIF v_event_payment_method = 'offline' THEN
        -- Event only allows offline payments
        v_payment_method := 'Offline';
    ELSIF v_event_payment_method = 'upi' THEN
        -- Event only allows online payments, but no screenshot
        v_payment_method := 'Online (UPI) - No Screenshot';
    ELSIF v_event_payment_method = 'both' THEN
        -- Event allows both, but no screenshot means offline request
        v_payment_method := 'Offline Request';
    ELSE
        v_payment_method := 'Unknown';
    END IF;
    
    RETURN v_payment_method;
END;
$$;

-- Create function to get detailed payment info for an attendee
CREATE OR REPLACE FUNCTION get_attendee_payment_details(
    p_attendee_id UUID
)
RETURNS TABLE(
    payment_method TEXT,
    payment_screenshot_url TEXT,
    payment_status TEXT,
    payment_submitted_at TIMESTAMP WITH TIME ZONE,
    payment_verified_at TIMESTAMP WITH TIME ZONE,
    payment_verified_by UUID,
    ai_validation_result JSONB,
    ai_confidence_score DECIMAL
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        get_attendee_payment_method(p_attendee_id) as payment_method,
        ea.payment_screenshot_url,
        ea.payment_status,
        ea.payment_submitted_at,
        ea.payment_verified_at,
        ea.payment_verified_by,
        ea.ai_validation_result,
        ea.ai_confidence_score
    FROM public.event_attendees ea
    WHERE ea.id = p_attendee_id;
END;
$$;

-- Create function to update payment method display for existing records
CREATE OR REPLACE FUNCTION fix_payment_method_display()
RETURNS TABLE(
    attendee_id UUID,
    user_id UUID,
    event_id UUID,
    old_display TEXT,
    new_display TEXT,
    has_screenshot BOOLEAN,
    event_payment_method TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_attendee RECORD;
    v_new_display TEXT;
BEGIN
    -- Process each attendee with payment status
    FOR v_attendee IN 
        SELECT 
            ea.id,
            ea.user_id,
            ea.event_id,
            ea.payment_screenshot_url,
            e.payment_method
        FROM public.event_attendees ea
        JOIN public.events e ON e.id = ea.event_id
        WHERE ea.payment_status IS NOT NULL
    LOOP
        -- Determine correct display method
        IF v_attendee.payment_screenshot_url IS NOT NULL AND v_attendee.payment_screenshot_url != '' THEN
            v_new_display := 'Online (UPI)';
        ELSIF v_attendee.payment_method = 'offline' THEN
            v_new_display := 'Offline';
        ELSIF v_attendee.payment_method = 'upi' THEN
            v_new_display := 'Online (UPI) - No Screenshot';
        ELSIF v_attendee.payment_method = 'both' THEN
            v_new_display := 'Offline Request';
        ELSE
            v_new_display := 'Unknown';
        END IF;
        
        -- Return result
        RETURN QUERY SELECT 
            v_attendee.id,
            v_attendee.user_id,
            v_attendee.event_id,
            'Previous Display'::TEXT as old_display,
            v_new_display,
            (v_attendee.payment_screenshot_url IS NOT NULL AND v_attendee.payment_screenshot_url != '') as has_screenshot,
            v_attendee.payment_method;
    END LOOP;
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION get_attendee_payment_method(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_attendee_payment_details(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION fix_payment_method_display() TO authenticated;

-- Add comments
COMMENT ON FUNCTION get_attendee_payment_method(UUID) IS 'Gets the correct payment method display for an attendee';
COMMENT ON FUNCTION get_attendee_payment_details(UUID) IS 'Gets detailed payment information for an attendee';
COMMENT ON FUNCTION fix_payment_method_display() IS 'Fixes payment method display for existing records';
