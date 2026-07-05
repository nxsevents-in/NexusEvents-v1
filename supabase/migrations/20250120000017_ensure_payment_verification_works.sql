-- Ensure payment verification works properly for hosts
-- This fixes the issue where hosts can't see pending payments for verification

-- Create function to get pending payments for event hosts
CREATE OR REPLACE FUNCTION get_pending_payments_for_host(p_event_id UUID, p_host_id UUID)
RETURNS TABLE(
    attendee_id UUID,
    user_id UUID,
    full_name TEXT,
    email TEXT,
    avatar_url TEXT,
    payment_screenshot_url TEXT,
    payment_submitted_at TIMESTAMP WITH TIME ZONE,
    ai_validation_result JSONB,
    ai_confidence_score DECIMAL,
    ai_validation_reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Verify the user is a host for this event
    IF NOT EXISTS (
        SELECT 1 FROM public.events 
        WHERE id = p_event_id 
        AND (creator_id = p_host_id OR id IN (
            SELECT event_id FROM public.event_hosts WHERE user_id = p_host_id
        ))
    ) THEN
        RAISE EXCEPTION 'User is not authorized to view payments for this event';
    END IF;
    
    -- Return pending payments with user details
    RETURN QUERY
    SELECT 
        ea.id as attendee_id,
        ea.user_id,
        p.full_name,
        p.email,
        p.avatar_url,
        ea.payment_screenshot_url,
        ea.payment_submitted_at,
        ea.ai_validation_result,
        ea.ai_confidence_score,
        ea.ai_validation_reason,
        ea.created_at
    FROM public.event_attendees ea
    JOIN public.profiles p ON p.id = ea.user_id
    WHERE ea.event_id = p_event_id
    AND ea.payment_status = 'pending'
    ORDER BY ea.payment_submitted_at ASC, ea.created_at ASC;
END;
$$;

-- Create function to verify payment with proper authorization
CREATE OR REPLACE FUNCTION verify_payment_with_auth(
    p_attendee_id UUID,
    p_status TEXT,
    p_verified_by UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_event_id UUID;
    v_user_id UUID;
    v_is_authorized BOOLEAN := FALSE;
BEGIN
    -- Get attendee details
    SELECT event_id, user_id INTO v_event_id, v_user_id
    FROM public.event_attendees
    WHERE id = p_attendee_id;
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Attendee not found';
    END IF;
    
    -- Check if user is authorized to verify payments for this event
    SELECT EXISTS (
        SELECT 1 FROM public.events 
        WHERE id = v_event_id 
        AND (creator_id = p_verified_by OR id IN (
            SELECT event_id FROM public.event_hosts WHERE user_id = p_verified_by
        ))
    ) INTO v_is_authorized;
    
    IF NOT v_is_authorized THEN
        RAISE EXCEPTION 'User is not authorized to verify payments for this event';
    END IF;
    
    -- Validate status
    IF p_status NOT IN ('verified', 'rejected') THEN
        RAISE EXCEPTION 'Invalid payment status. Must be verified or rejected';
    END IF;
    
    -- Update payment status
    UPDATE public.event_attendees
    SET 
        payment_status = p_status,
        payment_verified_at = CASE WHEN p_status = 'verified' THEN NOW() ELSE NULL END,
        payment_verified_by = p_verified_by
    WHERE id = p_attendee_id;
    
    -- Create notification for the attendee
    IF p_status = 'verified' THEN
        INSERT INTO public.notifications (
            user_id,
            title,
            message,
            type,
            event_id
        ) VALUES (
            v_user_id,
            'Payment Verified',
            'Your payment has been verified! You can now access your event ticket.',
            'success',
            v_event_id
        );
    ELSIF p_status = 'rejected' THEN
        INSERT INTO public.notifications (
            user_id,
            title,
            message,
            type,
            event_id
        ) VALUES (
            v_user_id,
            'Payment Rejected',
            'Your payment was rejected. Please contact the event host for assistance.',
            'error',
            v_event_id
        );
    END IF;
    
    RETURN TRUE;
END;
$$;

-- Create function to get payment verification summary for hosts
CREATE OR REPLACE FUNCTION get_payment_verification_summary(p_event_id UUID, p_host_id UUID)
RETURNS TABLE(
    total_attendees BIGINT,
    pending_payments BIGINT,
    verified_payments BIGINT,
    rejected_payments BIGINT,
    no_payment_required BIGINT,
    total_revenue DECIMAL
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_event_ticket_price DECIMAL;
BEGIN
    -- Verify the user is a host for this event
    IF NOT EXISTS (
        SELECT 1 FROM public.events 
        WHERE id = p_event_id 
        AND (creator_id = p_host_id OR id IN (
            SELECT event_id FROM public.event_hosts WHERE user_id = p_host_id
        ))
    ) THEN
        RAISE EXCEPTION 'User is not authorized to view payment summary for this event';
    END IF;
    
    -- Get event ticket price
    SELECT ticket_price INTO v_event_ticket_price
    FROM public.events
    WHERE id = p_event_id;
    
    -- If not a paid event, return zeros
    IF v_event_ticket_price IS NULL OR v_event_ticket_price <= 0 THEN
        RETURN QUERY SELECT 0::BIGINT, 0::BIGINT, 0::BIGINT, 0::BIGINT, 0::BIGINT, 0::DECIMAL;
        RETURN;
    END IF;
    
    -- Get payment summary
    RETURN QUERY
    SELECT 
        COUNT(*) as total_attendees,
        COUNT(*) FILTER (WHERE payment_status = 'pending') as pending_payments,
        COUNT(*) FILTER (WHERE payment_status = 'verified') as verified_payments,
        COUNT(*) FILTER (WHERE payment_status = 'rejected') as rejected_payments,
        COUNT(*) FILTER (WHERE payment_status IS NULL) as no_payment_required,
        (COUNT(*) FILTER (WHERE payment_status = 'verified') * v_event_ticket_price) as total_revenue
    FROM public.event_attendees
    WHERE event_id = p_event_id;
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION get_pending_payments_for_host(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION verify_payment_with_auth(UUID, TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_payment_verification_summary(UUID, UUID) TO authenticated;

-- Add comments
COMMENT ON FUNCTION get_pending_payments_for_host(UUID, UUID) IS 'Gets pending payments for event hosts with proper authorization';
COMMENT ON FUNCTION verify_payment_with_auth(UUID, TEXT, UUID) IS 'Verifies payment with proper authorization checks';
COMMENT ON FUNCTION get_payment_verification_summary(UUID, UUID) IS 'Gets payment verification summary for event hosts';
