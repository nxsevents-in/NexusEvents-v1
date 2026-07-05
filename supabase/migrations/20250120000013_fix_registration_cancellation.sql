-- Fix registration cancellation by creating a proper database function
-- This ensures cancellations work correctly regardless of RLS policies

-- Create function to cancel event registration
CREATE OR REPLACE FUNCTION cancel_event_registration(
    p_event_id UUID,
    p_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_attendee_record RECORD;
    v_event_title TEXT;
    v_creator_id UUID;
BEGIN
    -- Get the attendee record
    SELECT * INTO v_attendee_record
    FROM public.event_attendees
    WHERE event_id = p_event_id 
    AND user_id = p_user_id;
    
    -- Check if registration exists
    IF NOT FOUND THEN
        RETURN FALSE;
    END IF;
    
    -- Get event details for notification
    SELECT title, creator_id INTO v_event_title, v_creator_id
    FROM public.events
    WHERE id = p_event_id;
    
    -- Delete the registration
    DELETE FROM public.event_attendees
    WHERE event_id = p_event_id 
    AND user_id = p_user_id;
    
    -- Also delete any associated tickets
    DELETE FROM public.tickets
    WHERE event_id = p_event_id 
    AND user_id = p_user_id;
    
    -- Create notification for event creator (if not the same user)
    IF v_creator_id IS NOT NULL AND v_creator_id != p_user_id THEN
        INSERT INTO public.notifications (
            user_id,
            title,
            message,
            type,
            event_id,
            related_user_id
        ) VALUES (
            v_creator_id,
            'Registration Cancelled',
            'Someone has cancelled their registration for "' || COALESCE(v_event_title, 'your event') || '"',
            'info',
            p_event_id,
            p_user_id
        );
    END IF;
    
    RETURN TRUE;
END;
$$;

-- Create function to check if user is registered for an event
CREATE OR REPLACE FUNCTION is_user_registered(
    p_event_id UUID,
    p_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.event_attendees
        WHERE event_id = p_event_id 
        AND user_id = p_user_id
    );
END;
$$;

-- Create function to get user's registration status
CREATE OR REPLACE FUNCTION get_user_registration_status(
    p_event_id UUID,
    p_user_id UUID
)
RETURNS TABLE(
    is_registered BOOLEAN,
    status TEXT,
    created_at TIMESTAMP WITH TIME ZONE
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        TRUE as is_registered,
        ea.status,
        ea.created_at
    FROM public.event_attendees ea
    WHERE ea.event_id = p_event_id 
    AND ea.user_id = p_user_id
    
    UNION ALL
    
    SELECT 
        FALSE as is_registered,
        NULL::TEXT as status,
        NULL::TIMESTAMP WITH TIME ZONE as created_at
    WHERE NOT EXISTS (
        SELECT 1 FROM public.event_attendees
        WHERE event_id = p_event_id 
        AND user_id = p_user_id
    );
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION cancel_event_registration(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION is_user_registered(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_user_registration_status(UUID, UUID) TO authenticated;

-- Add comments
COMMENT ON FUNCTION cancel_event_registration(UUID, UUID) IS 'Cancels a user registration for an event and handles cleanup';
COMMENT ON FUNCTION is_user_registered(UUID, UUID) IS 'Checks if a user is registered for an event';
COMMENT ON FUNCTION get_user_registration_status(UUID, UUID) IS 'Gets detailed registration status for a user and event';
