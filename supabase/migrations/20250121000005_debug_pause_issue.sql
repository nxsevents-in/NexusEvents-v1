-- Debug and fix pause functionality

-- First, let's ensure all required columns exist
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active' CHECK (status IN ('active', 'paused', 'deleted'));
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS pause_reason TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS paused_by UUID REFERENCES auth.users(id);
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS paused_at TIMESTAMP WITH TIME ZONE;

-- Create a simple test function to check if pause works
CREATE OR REPLACE FUNCTION public.test_pause_event(
    p_event_id UUID,
    p_pause_reason TEXT,
    p_admin_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_result JSONB;
    v_event_exists BOOLEAN;
    v_columns_exist BOOLEAN;
BEGIN
    -- Check if event exists
    SELECT EXISTS(SELECT 1 FROM public.events WHERE id = p_event_id) INTO v_event_exists;
    
    -- Check if required columns exist
    SELECT EXISTS(
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'events' 
        AND column_name IN ('status', 'pause_reason', 'paused_by', 'paused_at')
    ) INTO v_columns_exist;
    
    -- Try to update the event
    IF v_event_exists AND v_columns_exist THEN
        UPDATE public.events
        SET 
            status = 'paused',
            pause_reason = p_pause_reason,
            paused_by = p_admin_id,
            paused_at = NOW(),
            updated_at = NOW()
        WHERE id = p_event_id;
        
        IF FOUND THEN
            v_result := jsonb_build_object(
                'success', true,
                'message', 'Event paused successfully',
                'event_id', p_event_id,
                'status', 'paused'
            );
        ELSE
            v_result := jsonb_build_object(
                'success', false,
                'message', 'Failed to update event',
                'event_id', p_event_id
            );
        END IF;
    ELSE
        v_result := jsonb_build_object(
            'success', false,
            'message', 'Event not found or columns missing',
            'event_exists', v_event_exists,
            'columns_exist', v_columns_exist
        );
    END IF;
    
    RETURN v_result;
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION public.test_pause_event(UUID, TEXT, UUID) TO authenticated;

-- Also recreate the main pause function with better debugging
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
    v_update_success BOOLEAN;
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
    GET DIAGNOSTICS v_update_success = ROW_COUNT;
    
    IF v_update_success = 0 THEN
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
    
    -- Log admin action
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
    
    RETURN TRUE;
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.pause_event_with_notification(UUID, TEXT, UUID) TO authenticated;

