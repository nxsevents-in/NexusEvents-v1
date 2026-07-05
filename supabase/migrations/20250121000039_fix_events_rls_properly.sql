-- PROPER RLS FIX: Enable RLS with correct policies
-- The issue was that private events had no visibility policy for other users

-- First, clean up any existing policies
DROP POLICY IF EXISTS "Allow all event access" ON public.events CASCADE;
DROP POLICY IF EXISTS "Authenticated users can view all events" ON public.events CASCADE;
DROP POLICY IF EXISTS "Anyone can view public events" ON public.events CASCADE;
DROP POLICY IF EXISTS "Users can view their own events" ON public.events CASCADE;
DROP POLICY IF EXISTS "Users can create events" ON public.events CASCADE;
DROP POLICY IF EXISTS "Users can update their own events" ON public.events CASCADE;
DROP POLICY IF EXISTS "Users can delete their own events" ON public.events CASCADE;
DROP POLICY IF EXISTS "Authenticated users can view private events" ON public.events CASCADE;
DROP POLICY IF EXISTS "View public events" ON public.events CASCADE;
DROP POLICY IF EXISTS "View private events" ON public.events CASCADE;
DROP POLICY IF EXISTS "View own events" ON public.events CASCADE;
DROP POLICY IF EXISTS "Create events" ON public.events CASCADE;
DROP POLICY IF EXISTS "Update own events" ON public.events CASCADE;
DROP POLICY IF EXISTS "Delete own events" ON public.events CASCADE;
DROP POLICY IF EXISTS "Public events visible" ON public.events CASCADE;
DROP POLICY IF EXISTS "All events for authenticated users" ON public.events CASCADE;
DROP POLICY IF EXISTS "Allow all access" ON public.events CASCADE;

-- Re-enable RLS
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;

-- Create the correct policies:

-- 1. Anyone can view public events
CREATE POLICY "Anyone can view public events" ON public.events
    FOR SELECT USING (is_public = true);

-- 2. Users can view their own events (both public and private)
CREATE POLICY "Users can view their own events" ON public.events
    FOR SELECT USING (auth.uid() = creator_id);

-- 3. Authenticated users can view private events (this was missing!)
CREATE POLICY "Authenticated users can view private events" ON public.events
    FOR SELECT USING (
        auth.uid() IS NOT NULL 
        AND is_public = false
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

-- This gives us the correct behavior:
-- - Public events: visible to everyone (including anonymous users)
-- - Private events: visible to authenticated users only
-- - Own events: visible to creators regardless of public/private status
-- - Management: creators can manage their events













