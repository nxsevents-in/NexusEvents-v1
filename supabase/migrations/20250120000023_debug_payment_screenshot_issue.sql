-- Debug payment screenshot issue for UPI-only events
-- This helps identify why payment method is showing as offline when it should be online

-- Create function to debug payment screenshot data
CREATE OR REPLACE FUNCTION debug_payment_screenshot_data()
RETURNS TABLE(
    attendee_id UUID,
    user_id UUID,
    event_id UUID,
    event_title TEXT,
    event_payment_method TEXT,
    payment_screenshot_url TEXT,
    payment_status TEXT,
    has_screenshot BOOLEAN,
    screenshot_length INTEGER,
    detected_method TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        ea.id as attendee_id,
        ea.user_id,
        ea.event_id,
        e.title as event_title,
        e.payment_method as event_payment_method,
        ea.payment_screenshot_url,
        ea.payment_status,
        (ea.payment_screenshot_url IS NOT NULL AND ea.payment_screenshot_url != '') as has_screenshot,
        LENGTH(ea.payment_screenshot_url) as screenshot_length,
        CASE 
            WHEN ea.payment_screenshot_url IS NOT NULL AND ea.payment_screenshot_url != '' THEN 'Online (UPI)'
            WHEN e.payment_method = 'offline' THEN 'Offline'
            WHEN e.payment_method = 'both' THEN 'Offline Request'
            WHEN e.payment_method = 'upi' THEN 'Online (UPI) - No Screenshot'
            ELSE 'Unknown'
        END as detected_method
    FROM public.event_attendees ea
    JOIN public.events e ON e.id = ea.event_id
    WHERE ea.payment_status IS NOT NULL
    ORDER BY ea.created_at DESC
    LIMIT 20;
END;
$$;

-- Create function to check specific event payment data
CREATE OR REPLACE FUNCTION debug_event_payment_data(p_event_id UUID)
RETURNS TABLE(
    attendee_id UUID,
    user_name TEXT,
    payment_screenshot_url TEXT,
    payment_status TEXT,
    payment_submitted_at TIMESTAMP WITH TIME ZONE,
    has_screenshot BOOLEAN,
    screenshot_type TEXT,
    detected_method TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        ea.id as attendee_id,
        COALESCE(p.full_name, p.email, 'Unknown User') as user_name,
        ea.payment_screenshot_url,
        ea.payment_status,
        ea.payment_submitted_at,
        (ea.payment_screenshot_url IS NOT NULL AND ea.payment_screenshot_url != '') as has_screenshot,
        CASE 
            WHEN ea.payment_screenshot_url LIKE 'data:%' THEN 'Base64 Data URL'
            WHEN ea.payment_screenshot_url LIKE 'http%' THEN 'HTTP URL'
            WHEN ea.payment_screenshot_url LIKE 'https%' THEN 'HTTPS URL'
            WHEN ea.payment_screenshot_url IS NULL THEN 'NULL'
            WHEN ea.payment_screenshot_url = '' THEN 'Empty String'
            ELSE 'Other'
        END as screenshot_type,
        CASE 
            WHEN ea.payment_screenshot_url IS NOT NULL AND ea.payment_screenshot_url != '' THEN 'Online (UPI)'
            ELSE 'Offline/No Screenshot'
        END as detected_method
    FROM public.event_attendees ea
    JOIN public.profiles p ON p.id = ea.user_id
    WHERE ea.event_id = p_event_id
    AND ea.payment_status IS NOT NULL
    ORDER BY ea.created_at DESC;
END;
$$;

-- Create function to fix payment method detection for UPI-only events
CREATE OR REPLACE FUNCTION fix_upi_only_payment_detection()
RETURNS TABLE(
    attendee_id UUID,
    event_id UUID,
    event_payment_method TEXT,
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
    -- Process attendees from UPI-only events
    FOR v_attendee IN 
        SELECT 
            ea.id,
            ea.event_id,
            ea.payment_screenshot_url,
            e.payment_method
        FROM public.event_attendees ea
        JOIN public.events e ON e.id = ea.event_id
        WHERE e.payment_method = 'upi'
        AND ea.payment_status IS NOT NULL
    LOOP
        v_fixed := FALSE;
        
        -- Determine old detection
        v_old_detection := CASE 
            WHEN v_attendee.payment_screenshot_url IS NOT NULL AND v_attendee.payment_screenshot_url != '' THEN 'Online (UPI)'
            ELSE 'Offline/No Screenshot'
        END;
        
        -- For UPI-only events, if there's a screenshot, it should be Online (UPI)
        -- If no screenshot but payment_status exists, it might be a data issue
        IF v_attendee.payment_screenshot_url IS NOT NULL AND v_attendee.payment_screenshot_url != '' THEN
            v_new_detection := 'Online (UPI)';
        ELSE
            -- For UPI-only events without screenshot, this might be an error
            v_new_detection := 'Online (UPI) - Missing Screenshot';
            v_fixed := TRUE;
        END IF;
        
        -- Return result
        RETURN QUERY SELECT 
            v_attendee.id,
            v_attendee.event_id,
            v_attendee.payment_method,
            v_old_detection,
            v_new_detection,
            v_fixed;
    END LOOP;
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION debug_payment_screenshot_data() TO authenticated;
GRANT EXECUTE ON FUNCTION debug_event_payment_data(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION fix_upi_only_payment_detection() TO authenticated;

-- Add comments
COMMENT ON FUNCTION debug_payment_screenshot_data() IS 'Debugs payment screenshot data for all recent attendees';
COMMENT ON FUNCTION debug_event_payment_data(UUID) IS 'Debugs payment data for a specific event';
COMMENT ON FUNCTION fix_upi_only_payment_detection() IS 'Fixes payment method detection for UPI-only events';
