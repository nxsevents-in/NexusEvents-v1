-- Fix add_event_host function to handle missing columns gracefully
-- This ensures the function works even if the new columns don't exist yet

CREATE OR REPLACE FUNCTION add_event_host(
    p_event_id UUID,
    p_user_email TEXT,
    p_role TEXT DEFAULT 'host',
    p_permissions JSONB DEFAULT '{"can_edit": false, "can_manage_guests": true, "can_manage_hosts": false}'::JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_user_id UUID;
    v_user_exists BOOLEAN;
    v_host_exists BOOLEAN;
    v_event_exists BOOLEAN;
    v_creator_id UUID;
    v_result JSONB;
    v_columns_exist BOOLEAN;
BEGIN
    -- Validate inputs
    IF p_event_id IS NULL OR p_user_email IS NULL OR p_user_email = '' THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Event ID and user email are required'
        );
    END IF;

    -- Check if event exists and get creator
    SELECT creator_id INTO v_creator_id
    FROM public.events
    WHERE id = p_event_id;
    
    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Event not found'
        );
    END IF;

    -- Check if user exists by email
    SELECT id INTO v_user_id
    FROM auth.users
    WHERE email = p_user_email;
    
    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'User with this email does not exist'
        );
    END IF;

    -- Check if user is already a host for this event
    SELECT EXISTS(
        SELECT 1 FROM public.event_hosts 
        WHERE event_id = p_event_id AND user_id = v_user_id
    ) INTO v_host_exists;
    
    IF v_host_exists THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'User is already a host for this event'
        );
    END IF;

    -- Check if user is the event creator (they're automatically a host)
    IF v_user_id = v_creator_id THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Event creator is automatically a host and cannot be added again'
        );
    END IF;

    -- Check if the new columns exist
    SELECT EXISTS(
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'event_hosts' 
        AND column_name = 'added_by'
        AND table_schema = 'public'
    ) INTO v_columns_exist;

    -- Insert the new host with appropriate columns
    IF v_columns_exist THEN
        -- Use new columns if they exist
        INSERT INTO public.event_hosts (
            event_id,
            user_id,
            role,
            permissions,
            added_by,
            added_at
        ) VALUES (
            p_event_id,
            v_user_id,
            p_role,
            p_permissions,
            auth.uid(),
            NOW()
        );
    ELSE
        -- Use basic columns if new ones don't exist
        INSERT INTO public.event_hosts (
            event_id,
            user_id,
            role
        ) VALUES (
            p_event_id,
            v_user_id,
            p_role
        );
    END IF;

    -- Create notification for the new host
    INSERT INTO public.notifications (
        user_id,
        title,
        message,
        type,
        event_id,
        related_user_id
    ) VALUES (
        v_user_id,
        'Added as Event Host',
        'You have been added as a host for an event',
        'info',
        p_event_id,
        auth.uid()
    );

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
        'New Host Added',
        p_user_email || ' has been added as a host for your event',
        'info',
        p_event_id,
        v_user_id
    );

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Host added successfully'
    );

EXCEPTION
    WHEN OTHERS THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Failed to add host: ' || SQLERRM
        );
END;
$$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION add_event_host(UUID, TEXT, TEXT, JSONB) TO authenticated;

-- Add comment
COMMENT ON FUNCTION add_event_host(UUID, TEXT, TEXT, JSONB) IS 'Adds a user as a host for an event with backward compatibility';
