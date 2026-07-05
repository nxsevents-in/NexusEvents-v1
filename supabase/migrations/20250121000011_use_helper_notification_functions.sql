-- Helper to notify event creator (reuses existing but ensures signature)
CREATE OR REPLACE FUNCTION public.notify_event_creator(
  p_event_id uuid,
  p_title text,
  p_message text,
  p_type text DEFAULT 'info',
  p_related_user_id uuid DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  PERFORM public.create_creator_notification(p_event_id, p_title, p_message, p_type, p_related_user_id);
END;
$$;

-- Helper to notify all hosts of an event (excluding creator)
CREATE OR REPLACE FUNCTION public.notify_event_hosts(
  p_event_id uuid,
  p_title text,
  p_message text,
  p_type text DEFAULT 'info',
  p_related_user_id uuid DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO public.notifications (user_id, title, message, type, event_id, related_user_id)
  SELECT eh.user_id, p_title, p_message, p_type, p_event_id, p_related_user_id
  FROM public.event_hosts eh
  JOIN public.events e ON e.id = eh.event_id
  WHERE eh.event_id = p_event_id
    AND eh.user_id <> e.creator_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.notify_event_creator(uuid, text, text, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.notify_event_hosts(uuid, text, text, text, uuid) TO authenticated;

-- Update pause to call helpers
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
    v_admin_name TEXT;
BEGIN
    SELECT title INTO v_event_title FROM public.events WHERE id = p_event_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Event not found: %', p_event_id; END IF;

    SELECT COALESCE(NULLIF(full_name, ''), 'Admin') INTO v_admin_name
    FROM public.profiles WHERE id = p_admin_id;
    IF v_admin_name IS NULL THEN v_admin_name := 'Admin'; END IF;

    UPDATE public.events
    SET registration_paused = true,
        pause_reason = p_pause_reason,
        updated_at = NOW()
    WHERE id = p_event_id;

    PERFORM public.notify_event_creator(
      p_event_id,
      'Event Registration Paused by Admin',
      'Registration for your event "' || v_event_title || '" has been paused by ' || v_admin_name || '. Reason: ' || p_pause_reason || '. If you have any questions, please contact us at nexusevents011@gmail.com',
      'warning',
      p_admin_id
    );

    PERFORM public.notify_event_hosts(
      p_event_id,
      'Event Registration Paused by Admin',
      'Registration for the event "' || v_event_title || '" has been paused by ' || v_admin_name || '. Reason: ' || p_pause_reason || '. If you have any questions, please contact us at nexusevents011@gmail.com',
      'warning',
      p_admin_id
    );

    RETURN TRUE;
END;
$$;

-- Update resume to call helpers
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
    v_admin_name TEXT;
BEGIN
    SELECT title INTO v_event_title FROM public.events WHERE id = p_event_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Event not found: %', p_event_id; END IF;

    SELECT COALESCE(NULLIF(full_name, ''), 'Admin') INTO v_admin_name
    FROM public.profiles WHERE id = p_admin_id;

    UPDATE public.events
    SET registration_paused = false,
        pause_reason = NULL,
        updated_at = NOW()
    WHERE id = p_event_id;

    PERFORM public.notify_event_creator(
      p_event_id,
      'Event Registration Resumed',
      'Registration for your event "' || v_event_title || '" has been resumed by ' || COALESCE(v_admin_name, 'Admin') || '.',
      'success',
      p_admin_id
    );

    PERFORM public.notify_event_hosts(
      p_event_id,
      'Event Registration Resumed',
      'Registration for the event "' || v_event_title || '" has been resumed by ' || COALESCE(v_admin_name, 'Admin') || '.',
      'success',
      p_admin_id
    );

    RETURN TRUE;
END;
$$;

GRANT EXECUTE ON FUNCTION public.pause_event_registration(UUID, TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.resume_event_registration(UUID, UUID) TO authenticated;

