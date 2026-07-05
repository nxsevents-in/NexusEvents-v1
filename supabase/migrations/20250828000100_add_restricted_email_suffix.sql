-- Add a column to restrict registrations by email suffix for private events
-- Stores a value like '@kccemsr.edu.in'.

alter table if exists public.events
add column if not exists restricted_email_suffix text;

comment on column public.events.restricted_email_suffix is
  'Optional email suffix restriction for registrations on private events (e.g., @kccemsr.edu.in)';


