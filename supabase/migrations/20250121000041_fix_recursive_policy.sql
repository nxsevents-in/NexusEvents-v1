-- FIX RECURSIVE POLICY: Remove the problematic "OR true" condition
-- The infinite recursion is caused by "OR true" in the policy condition

-- First, drop the problematic policy
DROP POLICY IF EXISTS "Users can view private events via direct link" ON public.events CASCADE;
DROP POLICY IF EXISTS "Allow all event operations" ON public.events CASCADE;

-- Clean up any other existing policies
DROP POLICY IF EXISTS "Allow all event access" ON public.events CASCADE;
DROP POLICY IF EXISTS "Authenticated users can view all events" ON public.events CASCADE;
DROP POLICY IF EXISTS "Anyone can view public events" ON public.events CASCADE;
DROP POLICY IF EXISTS "Users can view their own events" ON public.events CASCADE;
DROP POLICY IF EXISTS "Users can create events" ON public.events CASCADE;
DROP POLICY IF EXISTS "Users can update their own events" ON public.events CASCADE;
DROP POLICY IF EXISTS "Users can delete their own events" ON public.events CASCADE;
DROP POLICY IF EXISTS "Authenticated users can view private events" ON public.events CASCADE;

-- Re-enable RLS
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;

-- Create clean, non-recursive policies:

-- 1. Anyone can view public events
CREATE POLICY "Anyone can view public events" ON public.events
    FOR SELECT USING (is_public = true);

-- 2. Users can view their own events (both public and private)
CREATE POLICY "Users can view their own events" ON public.events
    FOR SELECT USING (auth.uid() = creator_id);

-- 3. Authenticated users can view private events they're involved with
-- WITHOUT the problematic "OR true" that was causing recursion
CREATE POLICY "Users can view private events they're involved with" ON public.events
    FOR SELECT USING (
        is_public = false 
        AND auth.uid() IS NOT NULL
        AND (
            auth.uid() = creator_id 
            OR EXISTS (
                SELECT 1 FROM event_attendees 
                WHERE event_attendees.event_id = events.id 
                AND event_attendees.user_id = auth.uid()
            )
            OR EXISTS (
                SELECT 1 FROM event_hosts 
                WHERE event_hosts.event_id = events.id 
                AND event_hosts.user_id = auth.uid()
            )
        )
    );

-- 4. Authenticated users can create events
CREATE POLICY "Users can create events" ON public.events
    FOR INSERT WITH CHECK (auth.uid() = creator_id);

-- 5. Users can update their own events
CREATE POLICY "Users can update their own events" ON public.events
    FOR UPDATE USING (auth.uid() = creator_id);

-- 6. Users can delete their own events
CREATE POLICY "Users can delete their own events" ON public.events
    FOR DELETE USING (auth.uid() = creator_id);

-- This gives us:
-- - Public events: visible to everyone
-- - Private events: visible to creators, attendees, and hosts only
-- - Own events: visible to creators regardless of public/private
-- - Management: creators can manage their events
-- - NO infinite recursion because we removed the "OR true"













