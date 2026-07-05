-- Harden pause/resume functions: set search_path, verify updates, clear errors

CREATE OR REPLACE FUNCTION public.pause_event_registration(
    p_event_id UUID,
    p_pause_reason TEXT,
    p_admin_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_event_title TEXT;
    v_creator_id UUID;
    v_update_count INTEGER := 0;
BEGIN
    SELECT title, creator_id INTO v_event_title, v_creator_id
    FROM public.events WHERE id = p_event_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Pause failed: event % not found', p_event_id;
    END IF;

    UPDATE public.events
    SET registration_paused = true,
        pause_reason = p_pause_reason,
        updated_at = NOW()
    WHERE id = p_event_id;
    GET DIAGNOSTICS v_update_count = ROW_COUNT;
    IF v_update_count = 0 THEN
        RAISE EXCEPTION 'Pause failed: no rows updated for event %', p_event_id;
    END IF;

    -- Creator notification (always "Admin")
    INSERT INTO public.notifications (user_id, title, message, type, event_id, related_user_id)
    VALUES (
      v_creator_id,
      'Event Registration Paused by Admin',
      'Registration for your event "' || v_event_title || '" has been paused by Admin. Reason: ' || p_pause_reason || '. If you have any questions, please contact us at nexusevents011@gmail.com',
      'warning', p_event_id, p_admin_id
    );

    -- Hosts notification (exclude creator)
    INSERT INTO public.notifications (user_id, title, message, type, event_id, related_user_id)
    SELECT eh.user_id,
      'Event Registration Paused by Admin',
      'Registration for the event "' || v_event_title || '" has been paused by Admin. Reason: ' || p_pause_reason || '. If you have any questions, please contact us at nexusevents011@gmail.com',
      'warning', p_event_id, p_admin_id
    FROM public.event_hosts eh
    WHERE eh.event_id = p_event_id
      AND eh.user_id <> v_creator_id;

    RETURN TRUE;
EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'pause_event_registration error: %', SQLERRM;
END;
$$;

CREATE OR REPLACE FUNCTION public.resume_event_registration(
    p_event_id UUID,
    p_admin_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_event_title TEXT;
    v_creator_id UUID;
    v_update_count INTEGER := 0;
BEGIN
    SELECT title, creator_id INTO v_event_title, v_creator_id
    FROM public.events WHERE id = p_event_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Resume failed: event % not found', p_event_id;
    END IF;

    UPDATE public.events
    SET registration_paused = false,
        pause_reason = NULL,
        updated_at = NOW()
    WHERE id = p_event_id;
    GET DIAGNOSTICS v_update_count = ROW_COUNT;
    IF v_update_count = 0 THEN
        RAISE EXCEPTION 'Resume failed: no rows updated for event %', p_event_id;
    END IF;

    -- Creator notification (always "Admin")
    INSERT INTO public.notifications (user_id, title, message, type, event_id, related_user_id)
    VALUES (
      v_creator_id,
      'Event Registration Resumed',
      'Registration for your event "' || v_event_title || '" has been resumed by Admin.',
      'success', p_event_id, p_admin_id
    );

    -- Hosts notification (exclude creator)
    INSERT INTO public.notifications (user_id, title, message, type, event_id, related_user_id)
    SELECT eh.user_id,
      'Event Registration Resumed',
      'Registration for the event "' || v_event_title || '" has been resumed by Admin.',
      'success', p_event_id, p_admin_id
    FROM public.event_hosts eh
    WHERE eh.event_id = p_event_id
      AND eh.user_id <> v_creator_id;

    RETURN TRUE;
EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'resume_event_registration error: %', SQLERRM;
END;
$$;

GRANT EXECUTE ON FUNCTION public.pause_event_registration(UUID, TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.resume_event_registration(UUID, UUID) TO authenticated;

