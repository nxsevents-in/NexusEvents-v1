-- Allow event hosts and creators to insert notifications for their attendees
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'notifications'
      AND policyname = 'Hosts can insert notifications for their attendees'
  ) THEN
    CREATE POLICY "Hosts can insert notifications for their attendees"
    ON public.notifications
    FOR INSERT
    TO authenticated
    WITH CHECK (
      -- Either the user is inserting for themselves (basic requirement)
      auth.uid() = user_id
      OR
      -- Or the user is a host/creator of an event and inserting for an attendee of that event
      EXISTS (
        SELECT 1 FROM public.event_attendees ea
        JOIN public.events e ON e.id = ea.event_id
        LEFT JOIN public.event_hosts eh ON eh.event_id = e.id
        WHERE ea.user_id = notifications.user_id -- The target user is an attendee
          AND (e.creator_id = auth.uid() OR eh.user_id = auth.uid()) -- The current user is host/creator
          AND (notifications.event_id = e.id) -- The notification is linked to the same event
      )
    );
  END IF;
END
$$;

-- Ensure users can insert their own notifications if the above check is too complex or fails
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'notifications'
      AND policyname = 'Users can insert their own notifications'
  ) THEN
    CREATE POLICY "Users can insert their own notifications"
    ON public.notifications
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);
  END IF;
END
$$;
