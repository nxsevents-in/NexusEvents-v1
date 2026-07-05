-- Allow admins to insert notifications for other users so admin RPCs can notify creators

-- Create policy (only if missing) to allow admins to insert notifications for others
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'notifications'
      AND policyname = 'Admins can insert notifications for others'
  ) THEN
    CREATE POLICY "Admins can insert notifications for others"
    ON public.notifications
    FOR INSERT
    TO authenticated
    WITH CHECK (
      EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = auth.uid()
          AND COALESCE(p.is_admin, false) = true
      )
    );
  END IF;
END
$$;

-- Optional view policy (only if missing) for admins to view notifications (for auditing)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'notifications'
      AND policyname = 'Admins can view notifications (auditing)'
  ) THEN
    CREATE POLICY "Admins can view notifications (auditing)"
    ON public.notifications
    FOR SELECT
    TO authenticated
    USING (
      user_id = auth.uid() OR EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = auth.uid()
          AND COALESCE(p.is_admin, false) = true
      )
    );
  END IF;
END
$$;
