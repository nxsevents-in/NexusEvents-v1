-- Add metadata column to notifications table for storing reminder types and other flexible data
ALTER TABLE public.notifications
ADD COLUMN IF NOT EXISTS metadata JSONB;
