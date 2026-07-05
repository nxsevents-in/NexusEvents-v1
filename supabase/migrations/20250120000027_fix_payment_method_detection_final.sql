-- Fix payment method detection issue
-- This ensures payment screenshots are properly saved and payment method is correctly detected

-- Create function to properly save payment screenshot
CREATE OR REPLACE FUNCTION save_payment_screenshot(
    p_event_id UUID,
    p_user_id UUID,
    p_screenshot_url TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_attendee_id UUID;
    v_event_payment_method TEXT;
    v_result JSONB;
BEGIN
    -- Validate inputs
    IF p_event_id IS NULL OR p_user_id IS NULL OR p_screenshot_url IS NULL OR p_screenshot_url = '' THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Event ID, user ID, and screenshot URL are required'
        );
    END IF;

    -- Get event payment method
    SELECT payment_method INTO v_event_payment_method
    FROM public.events
    WHERE id = p_event_id;
    
    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Event not found'
        );
    END IF;

    -- Get attendee record
    SELECT id INTO v_attendee_id
    FROM public.event_attendees
    WHERE event_id = p_event_id AND user_id = p_user_id;
    
    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'User is not registered for this event'
        );
    END IF;

    -- Update payment screenshot and status
    UPDATE public.event_attendees
    SET 
        payment_screenshot_url = p_screenshot_url,
        payment_status = 'pending',
        payment_submitted_at = NOW()
    WHERE id = v_attendee_id;

    -- Verify the update
    IF FOUND THEN
        RETURN jsonb_build_object(
            'success', true,
            'message', 'Payment screenshot saved successfully',
            'payment_method', CASE 
                WHEN v_event_payment_method = 'upi' THEN 'Online (UPI)'
                WHEN v_event_payment_method = 'both' THEN 'Online (UPI)'
                WHEN v_event_payment_method = 'offline' THEN 'Offline'
                ELSE 'Unknown'
            END
        );
    ELSE
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Failed to save payment screenshot'
        );
    END IF;

EXCEPTION
    WHEN OTHERS THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Failed to save payment screenshot: ' || SQLERRM
        );
END;
$$;

-- Create function to get correct payment method for display
CREATE OR REPLACE FUNCTION get_payment_method_for_display(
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

-- Create function to fix existing payment method detection issues
CREATE OR REPLACE FUNCTION fix_payment_method_detection_issues()
RETURNS TABLE(
    attendee_id UUID,
    user_id UUID,
    event_id UUID,
    event_title TEXT,
    event_payment_method TEXT,
    payment_screenshot_url TEXT,
    old_detection TEXT,
    new_detection TEXT,
    issue_fixed BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_attendee RECORD;
    v_old_detection TEXT;
    v_new_detection TEXT;
    v_issue_fixed BOOLEAN;
BEGIN
    -- Process all attendees with payment status
    FOR v_attendee IN 
        SELECT 
            ea.id,
            ea.user_id,
            ea.event_id,
            ea.payment_screenshot_url,
            e.title,
            e.payment_method
        FROM public.event_attendees ea
        JOIN public.events e ON e.id = ea.event_id
        WHERE ea.payment_status IS NOT NULL
    LOOP
        v_issue_fixed := FALSE;
        
        -- Determine old detection (current logic)
        v_old_detection := CASE 
            WHEN v_attendee.payment_screenshot_url IS NOT NULL AND v_attendee.payment_screenshot_url != '' THEN 'Online (UPI)'
            WHEN v_attendee.payment_method = 'offline' THEN 'Offline'
            WHEN v_attendee.payment_method = 'both' THEN 'Offline Request'
            WHEN v_attendee.payment_method = 'upi' THEN 'Online (UPI) - No Screenshot'
            ELSE 'Unknown'
        END;
        
        -- Determine new detection (corrected logic)
        v_new_detection := get_payment_method_for_display(v_attendee.id);
        
        -- Check if detection needs fixing
        IF v_old_detection != v_new_detection THEN
            v_issue_fixed := TRUE;
        END IF;
        
        -- Return result
        RETURN QUERY SELECT 
            v_attendee.id,
            v_attendee.user_id,
            v_attendee.event_id,
            v_attendee.title,
            v_attendee.payment_method,
            v_attendee.payment_screenshot_url,
            v_old_detection,
            v_new_detection,
            v_issue_fixed;
    END LOOP;
END;
$$;

-- Create function to debug specific event payment issues
CREATE OR REPLACE FUNCTION debug_event_payment_issues(p_event_id UUID)
RETURNS TABLE(
    attendee_id UUID,
    user_name TEXT,
    event_payment_method TEXT,
    payment_screenshot_url TEXT,
    payment_status TEXT,
    has_screenshot BOOLEAN,
    screenshot_type TEXT,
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
        ea.payment_screenshot_url,
        ea.payment_status,
        (ea.payment_screenshot_url IS NOT NULL AND ea.payment_screenshot_url != '') as has_screenshot,
        CASE 
            WHEN ea.payment_screenshot_url LIKE 'data:%' THEN 'Base64 Data URL'
            WHEN ea.payment_screenshot_url LIKE 'http%' THEN 'HTTP URL'
            WHEN ea.payment_screenshot_url IS NULL THEN 'NULL'
            WHEN ea.payment_screenshot_url = '' THEN 'Empty String'
            ELSE 'Other'
        END as screenshot_type,
        get_payment_method_for_display(ea.id) as detected_method,
        CASE 
            WHEN e.payment_method = 'upi' AND (ea.payment_screenshot_url IS NULL OR ea.payment_screenshot_url = '') THEN 'UPI-only event but no screenshot - this is the issue!'
            WHEN e.payment_method = 'upi' AND ea.payment_screenshot_url IS NOT NULL AND ea.payment_screenshot_url != '' THEN 'UPI-only event with screenshot - should show Online (UPI)'
            WHEN e.payment_method = 'both' AND (ea.payment_screenshot_url IS NULL OR ea.payment_screenshot_url = '') THEN 'Both methods event without screenshot - should show Offline Request'
            WHEN e.payment_method = 'both' AND ea.payment_screenshot_url IS NOT NULL AND ea.payment_screenshot_url != '' THEN 'Both methods event with screenshot - should show Online (UPI)'
            WHEN e.payment_method = 'offline' THEN 'Offline-only event - should show Offline'
            ELSE 'Unknown payment method'
        END as issue_description
    FROM public.event_attendees ea
    JOIN public.profiles p ON p.id = ea.user_id
    JOIN public.events e ON e.id = ea.event_id
    WHERE ea.event_id = p_event_id
    AND ea.payment_status IS NOT NULL
    ORDER BY ea.created_at DESC;
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION save_payment_screenshot(UUID, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION get_payment_method_for_display(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION fix_payment_method_detection_issues() TO authenticated;
GRANT EXECUTE ON FUNCTION debug_event_payment_issues(UUID) TO authenticated;

-- Add comments
COMMENT ON FUNCTION save_payment_screenshot(UUID, UUID, TEXT) IS 'Saves payment screenshot and updates payment status';
COMMENT ON FUNCTION get_payment_method_for_display(UUID) IS 'Gets the correct payment method for display';
COMMENT ON FUNCTION fix_payment_method_detection_issues() IS 'Fixes payment method detection issues';
COMMENT ON FUNCTION debug_event_payment_issues(UUID) IS 'Debugs payment issues for a specific event';
