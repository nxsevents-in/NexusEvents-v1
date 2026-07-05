-- Create the missing add_event_host function
-- This fixes the "Could not find the function public.add_event_host" error

-- Create function to add event host
CREATE OR REPLACE FUNCTION add_event_host(
    p_event_id UUID,
    p_user_email TEXT,
    p_role TEXT DEFAULT 'host',
    p_permissions JSONB DEFAULT '{"can_edit": false, "can_manage_guests": true, "can_manage_hosts": false}'::JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_user_exists BOOLEAN;
    v_host_exists BOOLEAN;
    v_event_exists BOOLEAN;
    v_creator_id UUID;
    v_result JSONB;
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
            'message', 'User with this email does not exist. Please ask them to sign up first.'
        );
    END IF;

    -- Check if user is already a host for this event
    SELECT EXISTS (
        SELECT 1 FROM public.event_hosts
        WHERE event_id = p_event_id AND user_id = v_user_id
    ) INTO v_host_exists;
    
    IF v_host_exists THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'User is already a host for this event'
        );
    END IF;

    -- Check if user is the event creator
    IF v_user_id = v_creator_id THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Event creator is automatically a host and cannot be added again'
        );
    END IF;

    -- Insert the new host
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

    -- Create notification for the new host
    INSERT INTO public.notifications (
        user_id,
        title,
        message,
        type,
        event_id
    ) VALUES (
        v_user_id,
        'Added as Event Host',
        'You have been added as a host for an event. You can now manage the event and its attendees.',
        'info',
        p_event_id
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

-- Create function to remove event host
CREATE OR REPLACE FUNCTION remove_event_host(
    p_event_id UUID,
    p_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_creator_id UUID;
    v_host_exists BOOLEAN;
BEGIN
    -- Validate inputs
    IF p_event_id IS NULL OR p_user_id IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Event ID and user ID are required'
        );
    END IF;

    -- Get event creator
    SELECT creator_id INTO v_creator_id
    FROM public.events
    WHERE id = p_event_id;
    
    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Event not found'
        );
    END IF;

    -- Check if user is the event creator
    IF p_user_id = v_creator_id THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Cannot remove event creator as host'
        );
    END IF;

    -- Check if host exists
    SELECT EXISTS (
        SELECT 1 FROM public.event_hosts
        WHERE event_id = p_event_id AND user_id = p_user_id
    ) INTO v_host_exists;
    
    IF NOT v_host_exists THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'User is not a host for this event'
        );
    END IF;

    -- Remove the host
    DELETE FROM public.event_hosts
    WHERE event_id = p_event_id AND user_id = p_user_id;

    -- Create notification for the removed host
    INSERT INTO public.notifications (
        user_id,
        title,
        message,
        type,
        event_id
    ) VALUES (
        p_user_id,
        'Removed as Event Host',
        'You have been removed as a host for an event.',
        'info',
        p_event_id
    );

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Host removed successfully'
    );

EXCEPTION
    WHEN OTHERS THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Failed to remove host: ' || SQLERRM
        );
END;
$$;

-- Create function to update host permissions
CREATE OR REPLACE FUNCTION update_host_permissions(
    p_event_id UUID,
    p_user_id UUID,
    p_permissions JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_creator_id UUID;
    v_host_exists BOOLEAN;
BEGIN
    -- Validate inputs
    IF p_event_id IS NULL OR p_user_id IS NULL OR p_permissions IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Event ID, user ID, and permissions are required'
        );
    END IF;

    -- Get event creator
    SELECT creator_id INTO v_creator_id
    FROM public.events
    WHERE id = p_event_id;
    
    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Event not found'
        );
    END IF;

    -- Check if user is the event creator
    IF p_user_id = v_creator_id THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Cannot modify permissions for event creator'
        );
    END IF;

    -- Check if host exists
    SELECT EXISTS (
        SELECT 1 FROM public.event_hosts
        WHERE event_id = p_event_id AND user_id = p_user_id
    ) INTO v_host_exists;
    
    IF NOT v_host_exists THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'User is not a host for this event'
        );
    END IF;

    -- Update permissions
    UPDATE public.event_hosts
    SET permissions = p_permissions
    WHERE event_id = p_event_id AND user_id = p_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Host permissions updated successfully'
    );

EXCEPTION
    WHEN OTHERS THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Failed to update host permissions: ' || SQLERRM
        );
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION add_event_host(UUID, TEXT, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION remove_event_host(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION update_host_permissions(UUID, UUID, JSONB) TO authenticated;

-- Add comments
COMMENT ON FUNCTION add_event_host(UUID, TEXT, TEXT, JSONB) IS 'Adds a user as a host for an event';
COMMENT ON FUNCTION remove_event_host(UUID, UUID) IS 'Removes a user as a host for an event';
COMMENT ON FUNCTION update_host_permissions(UUID, UUID, JSONB) IS 'Updates permissions for an event host';
