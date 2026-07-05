-- Remove the added status fields and use existing registration_paused field

-- Remove the columns I added (except pause_reason which we need for admin tracking)
ALTER TABLE public.events DROP COLUMN IF EXISTS status;
ALTER TABLE public.events DROP COLUMN IF EXISTS paused_by;
ALTER TABLE public.events DROP COLUMN IF EXISTS paused_at;

-- Add pause_reason field to track admin pauses (keep this one)
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS pause_reason TEXT;

-- Drop the functions I created
DROP FUNCTION IF EXISTS public.pause_event_with_notification(UUID, TEXT, UUID);
DROP FUNCTION IF EXISTS public.activate_event_with_notification(UUID, UUID);
DROP FUNCTION IF EXISTS public.test_pause_event(UUID, TEXT, UUID);
DROP FUNCTION IF EXISTS public.manual_pause_event(UUID, TEXT);
DROP FUNCTION IF EXISTS public.check_event_structure(UUID);

-- Create new function using existing registration_paused field
CREATE OR REPLACE FUNCTION public.pause_event_registration(
    p_event_id UUID,
    p_pause_reason TEXT,
    p_admin_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_event_title TEXT;
    v_creator_id UUID;
    v_admin_name TEXT;
    v_profile_exists BOOLEAN;
BEGIN
    -- Get event details
    SELECT title, creator_id INTO v_event_title, v_creator_id
    FROM public.events
    WHERE id = p_event_id;
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Event not found: %', p_event_id;
    END IF;
    
    -- Check if admin profile exists and get admin name
    SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id = p_admin_id) INTO v_profile_exists;
    
    IF v_profile_exists THEN
        SELECT full_name INTO v_admin_name
        FROM public.profiles
        WHERE id = p_admin_id;
        
        -- If full_name is null or empty, use a default
        IF v_admin_name IS NULL OR v_admin_name = '' THEN
            v_admin_name := 'Admin';
        END IF;
    ELSE
        v_admin_name := 'Admin';
    END IF;
    
    -- Update event registration_paused status and set pause_reason
    UPDATE public.events
    SET 
        registration_paused = true,
        pause_reason = p_pause_reason,
        updated_at = NOW()
    WHERE id = p_event_id;
    
    -- Create notification for event creator
    INSERT INTO public.notifications (
        user_id, 
        title, 
        message, 
        type, 
        event_id, 
        related_user_id
    ) VALUES (
        v_creator_id,
        'Event Registration Paused by Admin',
        'Registration for your event "' || v_event_title || '" has been paused by ' || v_admin_name || '. Reason: ' || p_pause_reason || '. If you have any questions, please contact us at nexusevents011@gmail.com',
        'warning',
        p_event_id,
        p_admin_id
    );
    
    -- Log admin action (only if function exists)
    BEGIN
        PERFORM public.log_admin_action(
            p_admin_id,
            'event_registration_paused',
            'event',
            p_event_id,
            jsonb_build_object(
                'event_title', v_event_title,
                'pause_reason', p_pause_reason,
                'creator_id', v_creator_id,
                'admin_name', v_admin_name
            )
        );
    EXCEPTION
        WHEN undefined_function THEN
            -- Ignore if log_admin_action doesn't exist
            NULL;
    END;
    
    RETURN TRUE;
END;
$$;

-- Create function to resume event registration
CREATE OR REPLACE FUNCTION public.resume_event_registration(
    p_event_id UUID,
    p_admin_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_event_title TEXT;
    v_creator_id UUID;
    v_admin_name TEXT;
    v_profile_exists BOOLEAN;
BEGIN
    -- Get event details
    SELECT title, creator_id INTO v_event_title, v_creator_id
    FROM public.events
    WHERE id = p_event_id;
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Event not found: %', p_event_id;
    END IF;
    
    -- Check if admin profile exists and get admin name
    SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id = p_admin_id) INTO v_profile_exists;
    
    IF v_profile_exists THEN
        SELECT full_name INTO v_admin_name
        FROM public.profiles
        WHERE id = p_admin_id;
        
        -- If full_name is null or empty, use a default
        IF v_admin_name IS NULL OR v_admin_name = '' THEN
            v_admin_name := 'Admin';
        END IF;
    ELSE
        v_admin_name := 'Admin';
    END IF;
    
    -- Update event registration_paused status and clear pause_reason
    UPDATE public.events
    SET 
        registration_paused = false,
        pause_reason = NULL,
        updated_at = NOW()
    WHERE id = p_event_id;
    
    -- Create notification for event creator
    INSERT INTO public.notifications (
        user_id, 
        title, 
        message, 
        type, 
        event_id, 
        related_user_id
    ) VALUES (
        v_creator_id,
        'Event Registration Resumed',
        'Registration for your event "' || v_event_title || '" has been resumed by ' || v_admin_name || '. Your event is now accepting registrations again.',
        'success',
        p_event_id,
        p_admin_id
    );
    
    -- Log admin action (only if function exists)
    BEGIN
        PERFORM public.log_admin_action(
            p_admin_id,
            'event_registration_resumed',
            'event',
            p_event_id,
            jsonb_build_object(
                'event_title', v_event_title,
                'creator_id', v_creator_id,
                'admin_name', v_admin_name
            )
        );
    EXCEPTION
        WHEN undefined_function THEN
            -- Ignore if log_admin_action doesn't exist
            NULL;
    END;
    
    RETURN TRUE;
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.pause_event_registration(UUID, TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.resume_event_registration(UUID, UUID) TO authenticated;
