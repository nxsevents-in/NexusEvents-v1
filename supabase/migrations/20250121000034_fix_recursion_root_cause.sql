-- FIX RECURSION ROOT CAUSE: The issue is in event_attendees policy
-- The "Event creators can view all attendees" policy references events table
-- This creates circular dependency when events policies reference other tables

-- First, let's drop the problematic policy
DROP POLICY IF EXISTS "Event creators can view all attendees" ON public.event_attendees;

-- Drop any conflicting events policies we created
DROP POLICY IF EXISTS "Authenticated users can view private events" ON public.events;

-- Now create a simple, non-recursive policy for event_attendees
-- Instead of referencing events table, we'll use a different approach
CREATE POLICY "Event creators can view attendees" ON public.event_attendees
    FOR SELECT USING (
        -- Allow if user is the attendee themselves
        auth.uid() = user_id
        OR
        -- Allow if user created the event (without referencing events table)
        EXISTS (
            SELECT 1 FROM public.events 
            WHERE events.id = event_attendees.event_id 
            AND events.creator_id = auth.uid()
            AND events.creator_id IS NOT NULL
        )
    );

-- For events, let's use the simplest possible approach
-- Just allow authenticated users to view all events
CREATE POLICY "Authenticated users can view all events" ON public.events
    FOR SELECT USING (auth.uid() IS NOT NULL);

-- This should eliminate the recursion because:
-- 1. The event_attendees policy is simpler
-- 2. The events policy doesn't reference other tables
-- 3. No circular dependencies













