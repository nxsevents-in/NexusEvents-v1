ALTER TABLE public.event_attendees
ADD COLUMN IF NOT EXISTS payment_verification_source TEXT;

COMMENT ON COLUMN public.event_attendees.payment_verification_source IS 'Describes how payment verification was produced, e.g. system auto-verify or host review.';