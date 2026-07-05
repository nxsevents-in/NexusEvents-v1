-- Allow events to be marked as non-cancellable (attendees cannot cancel registration).
-- When false, the cancel action shows a message that they may simply not show up.

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS is_cancellable BOOLEAN NOT NULL DEFAULT true;

COMMENT ON COLUMN public.events.is_cancellable IS 'If false, attendees cannot cancel their registration; they may simply not show up.';
