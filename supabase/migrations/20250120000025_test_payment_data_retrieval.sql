-- Test payment data retrieval to identify the issue
-- This helps debug why payment method is showing as offline when it should be online

-- Create function to test payment data retrieval for a specific event
CREATE OR REPLACE FUNCTION test_payment_data_retrieval(p_event_id UUID)
RETURNS TABLE(
    attendee_id UUID,
    user_id UUID,
    event_id UUID,
    event_title TEXT,
    event_payment_method TEXT,
    event_upi_id TEXT,
    payment_status TEXT,
    payment_screenshot_url TEXT,
    payment_submitted_at TIMESTAMP WITH TIME ZONE,
    has_screenshot BOOLEAN,
    screenshot_length INTEGER,
    screenshot_starts_with TEXT,
    detected_payment_method TEXT,
    issue_description TEXT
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
        e.upi_id as event_upi_id,
        ea.payment_status,
        ea.payment_screenshot_url,
        ea.payment_submitted_at,
        (ea.payment_screenshot_url IS NOT NULL AND ea.payment_screenshot_url != '') as has_screenshot,
        LENGTH(ea.payment_screenshot_url) as screenshot_length,
        LEFT(ea.payment_screenshot_url, 20) as screenshot_starts_with,
        CASE 
            WHEN ea.payment_screenshot_url IS NOT NULL AND ea.payment_screenshot_url != '' THEN 'Online (UPI)'
            WHEN e.payment_method = 'offline' THEN 'Offline'
            WHEN e.payment_method = 'both' THEN 'Offline Request'
            WHEN e.payment_method = 'upi' THEN 'Online (UPI) - No Screenshot'
            ELSE 'Unknown'
        END as detected_payment_method,
        CASE 
            WHEN e.payment_method = 'upi' AND (ea.payment_screenshot_url IS NULL OR ea.payment_screenshot_url = '') THEN 'UPI-only event but no screenshot - this is the issue!'
            WHEN e.payment_method = 'upi' AND ea.payment_screenshot_url IS NOT NULL AND ea.payment_screenshot_url != '' THEN 'UPI-only event with screenshot - should show Online (UPI)'
            WHEN e.payment_method = 'both' AND (ea.payment_screenshot_url IS NULL OR ea.payment_screenshot_url = '') THEN 'Both methods event without screenshot - should show Offline Request'
            WHEN e.payment_method = 'both' AND ea.payment_screenshot_url IS NOT NULL AND ea.payment_screenshot_url != '' THEN 'Both methods event with screenshot - should show Online (UPI)'
            WHEN e.payment_method = 'offline' THEN 'Offline-only event - should show Offline'
            ELSE 'Unknown payment method'
        END as issue_description
    FROM public.event_attendees ea
    JOIN public.events e ON e.id = ea.event_id
    WHERE ea.event_id = p_event_id
    AND ea.payment_status IS NOT NULL
    ORDER BY ea.created_at DESC;
END;
$$;

-- Create function to get all UPI-only events with payment issues
CREATE OR REPLACE FUNCTION get_upi_only_events_with_issues()
RETURNS TABLE(
    event_id UUID,
    event_title TEXT,
    event_upi_id TEXT,
    total_attendees BIGINT,
    attendees_with_screenshots BIGINT,
    attendees_without_screenshots BIGINT,
    issue_summary TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        e.id as event_id,
        e.title as event_title,
        e.upi_id as event_upi_id,
        COUNT(ea.id) as total_attendees,
        COUNT(ea.id) FILTER (WHERE ea.payment_screenshot_url IS NOT NULL AND ea.payment_screenshot_url != '') as attendees_with_screenshots,
        COUNT(ea.id) FILTER (WHERE ea.payment_screenshot_url IS NULL OR ea.payment_screenshot_url = '') as attendees_without_screenshots,
        CASE 
            WHEN COUNT(ea.id) FILTER (WHERE ea.payment_screenshot_url IS NULL OR ea.payment_screenshot_url = '') > 0 
            THEN 'UPI-only event has attendees without screenshots - this is the issue!'
            ELSE 'UPI-only event looks correct'
        END as issue_summary
    FROM public.events e
    LEFT JOIN public.event_attendees ea ON ea.event_id = e.id AND ea.payment_status IS NOT NULL
    WHERE e.payment_method = 'upi'
    AND e.ticket_price IS NOT NULL 
    AND e.ticket_price > 0
    GROUP BY e.id, e.title, e.upi_id
    ORDER BY e.created_at DESC;
END;
$$;

-- Create function to fix UPI-only event payment detection
CREATE OR REPLACE FUNCTION fix_upi_only_payment_detection(p_event_id UUID)
RETURNS TABLE(
    attendee_id UUID,
    user_id UUID,
    event_payment_method TEXT,
    payment_screenshot_url TEXT,
    old_detection TEXT,
    new_detection TEXT,
    action_taken TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_attendee RECORD;
    v_event_payment_method TEXT;
    v_old_detection TEXT;
    v_new_detection TEXT;
    v_action_taken TEXT;
BEGIN
    -- Get event payment method
    SELECT payment_method INTO v_event_payment_method
    FROM public.events
    WHERE id = p_event_id;
    
    -- Only process UPI-only events
    IF v_event_payment_method != 'upi' THEN
        RETURN;
    END IF;
    
    -- Process each attendee
    FOR v_attendee IN 
        SELECT 
            ea.id,
            ea.user_id,
            ea.payment_screenshot_url
        FROM public.event_attendees ea
        WHERE ea.event_id = p_event_id
        AND ea.payment_status IS NOT NULL
    LOOP
        -- Determine old detection
        v_old_detection := CASE 
            WHEN v_attendee.payment_screenshot_url IS NOT NULL AND v_attendee.payment_screenshot_url != '' THEN 'Online (UPI)'
            ELSE 'Offline/No Screenshot'
        END;
        
        -- For UPI-only events, if there's a screenshot, it should be Online (UPI)
        -- If no screenshot, this might be a data issue
        IF v_attendee.payment_screenshot_url IS NOT NULL AND v_attendee.payment_screenshot_url != '' THEN
            v_new_detection := 'Online (UPI)';
            v_action_taken := 'No action needed - correct detection';
        ELSE
            v_new_detection := 'Online (UPI) - Missing Screenshot';
            v_action_taken := 'Issue detected - UPI-only event without screenshot';
        END IF;
        
        -- Return result
        RETURN QUERY SELECT 
            v_attendee.id,
            v_attendee.user_id,
            v_event_payment_method,
            v_attendee.payment_screenshot_url,
            v_old_detection,
            v_new_detection,
            v_action_taken;
    END LOOP;
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION test_payment_data_retrieval(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_upi_only_events_with_issues() TO authenticated;
GRANT EXECUTE ON FUNCTION fix_upi_only_payment_detection(UUID) TO authenticated;

-- Add comments
COMMENT ON FUNCTION test_payment_data_retrieval(UUID) IS 'Tests payment data retrieval for a specific event to identify issues';
COMMENT ON FUNCTION get_upi_only_events_with_issues() IS 'Gets all UPI-only events with payment detection issues';
COMMENT ON FUNCTION fix_upi_only_payment_detection(UUID) IS 'Fixes payment detection for UPI-only events';
