-- Helper to check if current auth user is admin (bypasses RLS via security definer)
CREATE OR REPLACE FUNCTION public.is_admin_user()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_uid uuid;
  v_is_admin boolean := false;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RETURN false;
  END IF;
  SELECT COALESCE(is_admin, false) INTO v_is_admin
  FROM public.profiles
  WHERE user_id = v_uid;
  RETURN COALESCE(v_is_admin, false);
END;
$$;

REVOKE ALL ON FUNCTION public.is_admin_user() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin_user() TO authenticated;

-- Replace/ensure notification policies use is_admin_user()
DO $$
BEGIN
  -- Drop old admin insert policy if present (by name)
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'notifications' 
      AND policyname = 'Admins can insert notifications for others'
  ) THEN
    DROP POLICY "Admins can insert notifications for others" ON public.notifications;
  END IF;

  CREATE POLICY "Admins can insert notifications for others"
  ON public.notifications
  FOR INSERT
  TO authenticated
  WITH CHECK ( public.is_admin_user() );
END$$;

DO $$
BEGIN
  -- Drop old admin view policy if present (by name)
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'notifications' 
      AND policyname = 'Admins can view notifications (auditing)'
  ) THEN
    DROP POLICY "Admins can view notifications (auditing)" ON public.notifications;
  END IF;

  CREATE POLICY "Admins can view notifications (auditing)"
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING ( user_id = auth.uid() OR public.is_admin_user() );
END$$;

