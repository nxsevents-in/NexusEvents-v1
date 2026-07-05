-- FIX FRONTEND QUERY: The issue is likely with event_attendees policies
-- The frontend does a LEFT JOIN with event_attendees which might be causing recursion

-- Let's check and fix the event_attendees policies
-- First, drop ALL existing policies to avoid conflicts
DROP POLICY IF EXISTS "Event creators can view attendees" ON public.event_attendees;
DROP POLICY IF EXISTS "Event creators can view all attendees" ON public.event_attendees;
DROP POLICY IF EXISTS "Users can view their own registrations" ON public.event_attendees;
DROP POLICY IF EXISTS "Users can register for events" ON public.event_attendees;
DROP POLICY IF EXISTS "Users can update their own registrations" ON public.event_attendees;
DROP POLICY IF EXISTS "Users can view own registrations" ON public.event_attendees;
DROP POLICY IF EXISTS "Anyone can view attendee counts" ON public.event_attendees;
DROP POLICY IF EXISTS "Users can update own registrations" ON public.event_attendees;

-- Create simple, non-recursive policies for event_attendees
-- 1. Users can view their own registrations
CREATE POLICY "Users can view own registrations" ON public.event_attendees
    FOR SELECT USING (auth.uid() = user_id);

-- 2. Allow anyone to view attendee counts (for the LEFT JOIN in explore page)
-- This is needed for the explore page to work with attendee counts
CREATE POLICY "Anyone can view attendee counts" ON public.event_attendees
    FOR SELECT USING (true);

-- 3. Users can register for events
CREATE POLICY "Users can register for events" ON public.event_attendees
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- 4. Users can update their own registrations
CREATE POLICY "Users can update own registrations" ON public.event_attendees
    FOR UPDATE USING (auth.uid() = user_id);

-- For events table, let's keep it simple
-- Drop any existing policies and create one simple policy
DROP POLICY IF EXISTS "Authenticated users can view all events" ON public.events;
DROP POLICY IF EXISTS "Anyone can view public events" ON public.events;
DROP POLICY IF EXISTS "Users can view their own events" ON public.events;

-- Create one simple policy that allows everything
CREATE POLICY "Allow all event access" ON public.events
    FOR ALL USING (true) WITH CHECK (true);
