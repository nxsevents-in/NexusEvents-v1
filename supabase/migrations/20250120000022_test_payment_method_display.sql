-- Test payment method display functionality
-- This helps verify that payment method detection is working correctly

-- Create function to test payment method display for all attendees
CREATE OR REPLACE FUNCTION test_payment_method_display()
RETURNS TABLE(
    attendee_id UUID,
    user_name TEXT,
    event_title TEXT,
    payment_screenshot_url TEXT,
    event_payment_method TEXT,
    detected_payment_method TEXT,
    payment_status TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        ea.id as attendee_id,
        COALESCE(p.full_name, p.email, 'Unknown User') as user_name,
        e.title as event_title,
        ea.payment_screenshot_url,
        e.payment_method as event_payment_method,
        get_attendee_payment_method(ea.id) as detected_payment_method,
        ea.payment_status
    FROM public.event_attendees ea
    JOIN public.profiles p ON p.id = ea.user_id
    JOIN public.events e ON e.id = ea.event_id
    WHERE ea.payment_status IS NOT NULL
    ORDER BY ea.created_at DESC
    LIMIT 50;
END;
$$;

-- Create function to get payment method statistics
CREATE OR REPLACE FUNCTION get_payment_method_stats()
RETURNS TABLE(
    total_attendees BIGINT,
    online_payments BIGINT,
    offline_payments BIGINT,
    offline_requests BIGINT,
    unknown_methods BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        COUNT(*) as total_attendees,
        COUNT(*) FILTER (WHERE get_attendee_payment_method(ea.id) = 'Online (UPI)') as online_payments,
        COUNT(*) FILTER (WHERE get_attendee_payment_method(ea.id) = 'Offline') as offline_payments,
        COUNT(*) FILTER (WHERE get_attendee_payment_method(ea.id) = 'Offline Request') as offline_requests,
        COUNT(*) FILTER (WHERE get_attendee_payment_method(ea.id) = 'Unknown') as unknown_methods
    FROM public.event_attendees ea
    WHERE ea.payment_status IS NOT NULL;
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION test_payment_method_display() TO authenticated;
GRANT EXECUTE ON FUNCTION get_payment_method_stats() TO authenticated;

-- Add comments
COMMENT ON FUNCTION test_payment_method_display() IS 'Tests payment method display for recent attendees';
COMMENT ON FUNCTION get_payment_method_stats() IS 'Gets statistics about payment methods used';
