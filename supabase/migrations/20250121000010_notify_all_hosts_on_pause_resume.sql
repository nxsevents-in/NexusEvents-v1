-- Update pause/resume functions to notify creator and all hosts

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
BEGIN
    SELECT title, creator_id INTO v_event_title, v_creator_id
    FROM public.events WHERE id = p_event_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Event not found: %', p_event_id; END IF;

    SELECT COALESCE(NULLIF(full_name, ''), 'Admin') INTO v_admin_name
    FROM public.profiles WHERE id = p_admin_id;
    IF v_admin_name IS NULL THEN v_admin_name := 'Admin'; END IF;

    UPDATE public.events
    SET registration_paused = true,
        pause_reason = p_pause_reason,
        updated_at = NOW()
    WHERE id = p_event_id;

    -- Notify creator
    INSERT INTO public.notifications (user_id, title, message, type, event_id, related_user_id)
    VALUES (
      v_creator_id,
      'Event Registration Paused by Admin',
      'Registration for your event "' || v_event_title || '" has been paused by ' || v_admin_name || '. Reason: ' || p_pause_reason || '. Contact: nexusevents011@gmail.com',
      'warning', p_event_id, p_admin_id
    );

    -- Notify all hosts
    INSERT INTO public.notifications (user_id, title, message, type, event_id, related_user_id)
    SELECT eh.user_id,
      'Event Registration Paused by Admin',
      'Registration for the event "' || v_event_title || '" has been paused by ' || v_admin_name || '. Reason: ' || p_pause_reason || '. Contact: nexusevents011@gmail.com',
      'warning', p_event_id, p_admin_id
    FROM public.event_hosts eh
    WHERE eh.event_id = p_event_id
      AND eh.user_id <> v_creator_id; -- creator already notified

    RETURN TRUE;
END;
$$;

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
BEGIN
    SELECT title, creator_id INTO v_event_title, v_creator_id
    FROM public.events WHERE id = p_event_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Event not found: %', p_event_id; END IF;

    SELECT COALESCE(NULLIF(full_name, ''), 'Admin') INTO v_admin_name
    FROM public.profiles WHERE id = p_admin_id;
    IF v_admin_name IS NULL THEN v_admin_name := 'Admin'; END IF;

    UPDATE public.events
    SET registration_paused = false,
        pause_reason = NULL,
        updated_at = NOW()
    WHERE id = p_event_id;

    -- Notify creator
    INSERT INTO public.notifications (user_id, title, message, type, event_id, related_user_id)
    VALUES (
      v_creator_id,
      'Event Registration Resumed',
      'Registration for your event "' || v_event_title || '" has been resumed by ' || v_admin_name || '.',
      'success', p_event_id, p_admin_id
    );

    -- Notify all hosts
    INSERT INTO public.notifications (user_id, title, message, type, event_id, related_user_id)
    SELECT eh.user_id,
      'Event Registration Resumed',
      'Registration for the event "' || v_event_title || '" has been resumed by ' || v_admin_name || '.',
      'success', p_event_id, p_admin_id
    FROM public.event_hosts eh
    WHERE eh.event_id = p_event_id
      AND eh.user_id <> v_creator_id; -- creator already notified

    RETURN TRUE;
END;
$$;

-- Ensure authenticated can execute
GRANT EXECUTE ON FUNCTION public.pause_event_registration(UUID, TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.resume_event_registration(UUID, UUID) TO authenticated;

