-- Fix type mismatch in pause functions

-- Drop and recreate the pause function with correct types
DROP FUNCTION IF EXISTS public.pause_event_with_notification(UUID, TEXT, UUID);
CREATE OR REPLACE FUNCTION public.pause_event_with_notification(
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
    v_update_count INTEGER;  -- Changed from BOOLEAN to INTEGER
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
        WHERE user_id = p_admin_id;
        
        -- If full_name is null or empty, use a default
        IF v_admin_name IS NULL OR v_admin_name = '' THEN
            v_admin_name := 'Admin';
        END IF;
    ELSE
        v_admin_name := 'Admin';
    END IF;
    
    -- Update event status
    UPDATE public.events
    SET 
        status = 'paused',
        pause_reason = p_pause_reason,
        paused_by = p_admin_id,
        paused_at = NOW(),
        updated_at = NOW()
    WHERE id = p_event_id;
    
    -- Check if update was successful
    GET DIAGNOSTICS v_update_count = ROW_COUNT;
    
    IF v_update_count = 0 THEN
        RAISE EXCEPTION 'Failed to update event status for event: %', p_event_id;
    END IF;
    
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
        'Event Paused by Admin',
        'Your event "' || v_event_title || '" has been paused by ' || v_admin_name || '. Reason: ' || p_pause_reason || '. If you have any questions, please contact us at nexusevents011@gmail.com',
        'warning',
        p_event_id,
        p_admin_id
    );
    
    -- Log admin action (only if function exists)
    BEGIN
        PERFORM public.log_admin_action(
            p_admin_id,
            'event_paused',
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

-- Also create the activate function
DROP FUNCTION IF EXISTS public.activate_event_with_notification(UUID, UUID);
CREATE OR REPLACE FUNCTION public.activate_event_with_notification(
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
    v_update_count INTEGER;  -- Changed from BOOLEAN to INTEGER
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
        WHERE user_id = p_admin_id;
        
        -- If full_name is null or empty, use a default
        IF v_admin_name IS NULL OR v_admin_name = '' THEN
            v_admin_name := 'Admin';
        END IF;
    ELSE
        v_admin_name := 'Admin';
    END IF;
    
    -- Update event status
    UPDATE public.events
    SET 
        status = 'active',
        pause_reason = NULL,
        paused_by = NULL,
        paused_at = NULL,
        updated_at = NOW()
    WHERE id = p_event_id;
    
    -- Check if update was successful
    GET DIAGNOSTICS v_update_count = ROW_COUNT;
    
    IF v_update_count = 0 THEN
        RAISE EXCEPTION 'Failed to update event status for event: %', p_event_id;
    END IF;
    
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
        'Event Reactivated',
        'Your event "' || v_event_title || '" has been reactivated by ' || v_admin_name || '. Your event is now live again.',
        'success',
        p_event_id,
        p_admin_id
    );
    
    -- Log admin action (only if function exists)
    BEGIN
        PERFORM public.log_admin_action(
            p_admin_id,
            'event_activated',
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
GRANT EXECUTE ON FUNCTION public.pause_event_with_notification(UUID, TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.activate_event_with_notification(UUID, UUID) TO authenticated;

