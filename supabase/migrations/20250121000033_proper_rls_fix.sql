-- PROPER RLS FIX: Work with existing base schema policies
-- The issue is that base schema already has policies, and we're creating conflicts

-- First, let's see what policies exist and drop any conflicting ones
DROP POLICY IF EXISTS "Allow all access" ON public.events;
DROP POLICY IF EXISTS "View public events" ON public.events;
DROP POLICY IF EXISTS "View private events" ON public.events;
DROP POLICY IF EXISTS "View own events" ON public.events;
DROP POLICY IF EXISTS "Create events" ON public.events;
DROP POLICY IF EXISTS "Update own events" ON public.events;
DROP POLICY IF EXISTS "Delete own events" ON public.events;
DROP POLICY IF EXISTS "Public events visible" ON public.events;
DROP POLICY IF EXISTS "All events for authenticated users" ON public.events;
DROP POLICY IF EXISTS "Authenticated users can view all events" ON public.events;

-- Re-enable RLS (it should already be enabled from base schema)
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;

-- The base schema already has these policies:
-- "Anyone can view public events" - allows viewing public events
-- "Users can view their own events" - allows viewing own events
-- "Users can create events" - allows creating events
-- "Users can update their own events" - allows updating own events  
-- "Users can delete their own events" - allows deleting own events

-- We just need to add ONE policy for private event access
CREATE POLICY "Authenticated users can view private events" ON public.events
    FOR SELECT USING (
        auth.uid() IS NOT NULL 
        AND is_public = false
    );

-- This gives us:
-- 1. Public events: visible to anyone (from base schema)
-- 2. Private events: visible to authenticated users (new policy)
-- 3. Own events: visible to creators (from base schema)
-- 4. Management: creators can manage their events (from base schema)













