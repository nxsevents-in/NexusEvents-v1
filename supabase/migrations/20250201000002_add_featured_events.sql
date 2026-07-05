-- Add is_featured to events. Featured events appear at top of Explore; can include private events (they stay private for RSVP/domain).
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT false;

COMMENT ON COLUMN public.events.is_featured IS 'When true, event is shown in Featured section on Explore. Can be set for ongoing or upcoming events (including private).';

-- Allow admins to update any event (e.g. set is_featured). Creators already have "Update own events".
DROP POLICY IF EXISTS "Admins can update events" ON public.events;
CREATE POLICY "Admins can update events" ON public.events
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.user_id = auth.uid() AND profiles.is_admin = true
    )
  );
