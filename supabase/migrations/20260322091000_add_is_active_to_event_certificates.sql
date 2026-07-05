-- Add is_active column to event_certificates
ALTER TABLE public.event_certificates 
ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT false;
