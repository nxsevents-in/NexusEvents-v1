-- Fix payment status flow and ensure proper status updates
-- This addresses the issue where payment status shows "loading" instead of proper states

-- Create function to properly handle payment status updates
CREATE OR REPLACE FUNCTION update_payment_status_on_rsvp()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_event_ticket_price DECIMAL;
    v_event_payment_method TEXT;
BEGIN
    -- Get event details
    SELECT ticket_price, payment_method INTO v_event_ticket_price, v_event_payment_method
    FROM public.events
    WHERE id = NEW.event_id;
    
    -- If this is a paid event, set appropriate payment status
    IF v_event_ticket_price IS NOT NULL AND v_event_ticket_price > 0 THEN
        -- For paid events, set payment status based on payment method
        IF v_event_payment_method = 'offline' THEN
            NEW.payment_status = 'pending';
        ELSIF v_event_payment_method = 'online' OR v_event_payment_method = 'both' THEN
            -- For online payments, start with 'pending' until screenshot is uploaded
            NEW.payment_status = 'pending';
        ELSE
            -- Default to 'pending' for any paid event
            NEW.payment_status = 'pending';
        END IF;
    ELSE
        -- For free events, payment status is not required
        NEW.payment_status = NULL;
    END IF;
    
    RETURN NEW;
END;
$$;

-- Create trigger for new RSVPs
DROP TRIGGER IF EXISTS trigger_update_payment_status_on_rsvp ON public.event_attendees;
CREATE TRIGGER trigger_update_payment_status_on_rsvp
    BEFORE INSERT ON public.event_attendees
    FOR EACH ROW
    EXECUTE FUNCTION update_payment_status_on_rsvp();

-- Create function to handle payment screenshot upload
CREATE OR REPLACE FUNCTION handle_payment_screenshot_upload()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- When a payment screenshot is uploaded, ensure status is 'pending'
    IF NEW.payment_screenshot_url IS NOT NULL AND OLD.payment_screenshot_url IS NULL THEN
        NEW.payment_status = 'pending';
        NEW.payment_submitted_at = NOW();
    END IF;
    
    RETURN NEW;
END;
$$;

-- Create trigger for payment screenshot updates
DROP TRIGGER IF EXISTS trigger_handle_payment_screenshot_upload ON public.event_attendees;
CREATE TRIGGER trigger_handle_payment_screenshot_upload
    BEFORE UPDATE ON public.event_attendees
    FOR EACH ROW
    EXECUTE FUNCTION handle_payment_screenshot_upload();

-- Create function to get payment status with proper fallbacks
CREATE OR REPLACE FUNCTION get_attendee_payment_status(
    p_event_id UUID,
    p_user_id UUID
)
RETURNS TABLE(
    payment_status TEXT,
    payment_screenshot_url TEXT,
    payment_submitted_at TIMESTAMP WITH TIME ZONE,
    payment_verified_at TIMESTAMP WITH TIME ZONE,
    payment_verified_by UUID
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        ea.payment_status,
        ea.payment_screenshot_url,
        ea.payment_submitted_at,
        ea.payment_verified_at,
        ea.payment_verified_by
    FROM public.event_attendees ea
    WHERE ea.event_id = p_event_id 
    AND ea.user_id = p_user_id;
END;
$$;

-- Create function to verify payment (for hosts)
CREATE OR REPLACE FUNCTION verify_attendee_payment(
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
BEGIN
    -- Get attendee details
    SELECT event_id, user_id INTO v_event_id, v_user_id
    FROM public.event_attendees
    WHERE id = p_attendee_id;
    
    IF NOT FOUND THEN
        RETURN FALSE;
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

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION get_attendee_payment_status(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION verify_attendee_payment(UUID, TEXT, UUID) TO authenticated;

-- Add comments
COMMENT ON FUNCTION update_payment_status_on_rsvp() IS 'Sets appropriate payment status when user RSVPs to paid events';
COMMENT ON FUNCTION handle_payment_screenshot_upload() IS 'Handles payment screenshot upload and status updates';
COMMENT ON FUNCTION get_attendee_payment_status(UUID, UUID) IS 'Gets payment status for an attendee with proper fallbacks';
COMMENT ON FUNCTION verify_attendee_payment(UUID, TEXT, UUID) IS 'Verifies or rejects payment and sends notifications';
