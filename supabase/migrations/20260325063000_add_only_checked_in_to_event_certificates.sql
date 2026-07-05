-- Add only_checked_in column to event_certificates
ALTER TABLE public.event_certificates 
ADD COLUMN IF NOT EXISTS only_checked_in BOOLEAN NOT NULL DEFAULT FALSE;