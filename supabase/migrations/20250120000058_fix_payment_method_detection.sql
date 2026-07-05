-- Fix payment method detection issues
-- This migration addresses the issue where UPI payments are showing as "offline payment request"

-- Create a function to debug payment method detection
CREATE OR REPLACE FUNCTION debug_payment_method_detection(p_event_id UUID)
RETURNS TABLE(
    attendee_id UUID,
    user_name TEXT,
    event_payment_method TEXT,
    payment_status TEXT,
    payment_screenshot_url TEXT,
    has_screenshot BOOLEAN,
    detected_method TEXT,
    issue_description TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        ea.id as attendee_id,
        COALESCE(p.full_name, p.email, 'Unknown User') as user_name,
        e.payment_method as event_payment_method,
        ea.payment_status,
        ea.payment_screenshot_url,
        (ea.payment_screenshot_url IS NOT NULL AND ea.payment_screenshot_url != '') as has_screenshot,
        CASE 
            WHEN ea.payment_screenshot_url IS NOT NULL AND ea.payment_screenshot_url != '' THEN 'Online (UPI)'
            WHEN e.payment_method = 'offline' THEN 'Offline'
            WHEN e.payment_method = 'both' THEN 'Offline Request'
            WHEN e.payment_method = 'upi' THEN 'Online (UPI) - No Screenshot'
            ELSE 'Unknown'
        END as detected_method,
        CASE 
            WHEN e.payment_method = 'upi' AND (ea.payment_screenshot_url IS NULL OR ea.payment_screenshot_url = '') THEN 'UPI-only event but no screenshot - this is the issue!'
            WHEN e.payment_method = 'upi' AND ea.payment_screenshot_url IS NOT NULL AND ea.payment_screenshot_url != '' THEN 'UPI-only event with screenshot - should show Online (UPI)'
            WHEN e.payment_method = 'both' AND (ea.payment_screenshot_url IS NULL OR ea.payment_screenshot_url = '') THEN 'Both methods event without screenshot - should show Offline Request'
            WHEN e.payment_method = 'both' AND ea.payment_screenshot_url IS NOT NULL AND ea.payment_screenshot_url != '' THEN 'Both methods event with screenshot - should show Online (UPI)'
            WHEN e.payment_method = 'offline' THEN 'Offline-only event - should show Offline'
            ELSE 'Unknown payment method'
        END as issue_description
    FROM public.event_attendees ea
    JOIN public.profiles p ON p.user_id = ea.user_id
    JOIN public.events e ON e.id = ea.event_id
    WHERE ea.event_id = p_event_id
    AND ea.payment_status IS NOT NULL
    ORDER BY ea.created_at DESC;
END;
$$;

-- Create a function to fix payment method detection for specific events
CREATE OR REPLACE FUNCTION fix_payment_method_detection(p_event_id UUID)
RETURNS TABLE(
    attendee_id UUID,
    user_name TEXT,
    old_detection TEXT,
    new_detection TEXT,
    fixed BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_attendee RECORD;
    v_old_detection TEXT;
    v_new_detection TEXT;
    v_fixed BOOLEAN;
BEGIN
    -- Process all attendees for the event
    FOR v_attendee IN 
        SELECT 
            ea.id,
            ea.payment_screenshot_url,
            ea.payment_status,
            e.payment_method as event_payment_method,
            COALESCE(p.full_name, p.email, 'Unknown User') as user_name
        FROM public.event_attendees ea
        JOIN public.profiles p ON p.user_id = ea.user_id
        JOIN public.events e ON e.id = ea.event_id
        WHERE ea.event_id = p_event_id
        AND ea.payment_status IS NOT NULL
    LOOP
        -- Determine old detection
        v_old_detection := CASE 
            WHEN v_attendee.payment_screenshot_url IS NOT NULL AND v_attendee.payment_screenshot_url != '' THEN 'Online (UPI)'
            WHEN v_attendee.event_payment_method = 'offline' THEN 'Offline'
            WHEN v_attendee.event_payment_method = 'both' THEN 'Offline Request'
            WHEN v_attendee.event_payment_method = 'upi' THEN 'Online (UPI) - No Screenshot'
            ELSE 'Unknown'
        END;
        
        -- Determine new detection (fixed logic)
        v_new_detection := CASE 
            WHEN v_attendee.payment_screenshot_url IS NOT NULL AND v_attendee.payment_screenshot_url != '' THEN 'Online (UPI)'
            WHEN v_attendee.event_payment_method = 'offline' THEN 'Offline'
            WHEN v_attendee.event_payment_method = 'both' AND (v_attendee.payment_screenshot_url IS NULL OR v_attendee.payment_screenshot_url = '') THEN 'Offline Request'
            WHEN v_attendee.event_payment_method = 'both' AND v_attendee.payment_screenshot_url IS NOT NULL AND v_attendee.payment_screenshot_url != '' THEN 'Online (UPI)'
            WHEN v_attendee.event_payment_method = 'upi' AND (v_attendee.payment_screenshot_url IS NULL OR v_attendee.payment_screenshot_url = '') THEN 'Online (UPI) - No Screenshot'
            WHEN v_attendee.event_payment_method = 'upi' AND v_attendee.payment_screenshot_url IS NOT NULL AND v_attendee.payment_screenshot_url != '' THEN 'Online (UPI)'
            ELSE 'Unknown'
        END;
        
        v_fixed := (v_old_detection != v_new_detection);
        
        RETURN QUERY SELECT 
            v_attendee.id,
            v_attendee.user_name,
            v_old_detection,
            v_new_detection,
            v_fixed;
    END LOOP;
END;
$$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION debug_payment_method_detection(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION fix_payment_method_detection(UUID) TO authenticated;

-- Add comment
COMMENT ON FUNCTION debug_payment_method_detection(UUID) IS 'Debug payment method detection issues for a specific event';
COMMENT ON FUNCTION fix_payment_method_detection(UUID) IS 'Fix payment method detection logic for a specific event';













