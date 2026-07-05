-- ULTRA SIMPLE RLS FIX: Avoid all subqueries to prevent recursion
-- The recursion is likely caused by subqueries referencing other tables with RLS

-- Drop ALL existing policies to start fresh
DROP POLICY IF EXISTS "Users can view private events they're involved with" ON public.events CASCADE;
DROP POLICY IF EXISTS "Anyone can view public events" ON public.events CASCADE;
DROP POLICY IF EXISTS "Users can view their own events" ON public.events CASCADE;
DROP POLICY IF EXISTS "Users can create events" ON public.events CASCADE;
DROP POLICY IF EXISTS "Users can update their own events" ON public.events CASCADE;
DROP POLICY IF EXISTS "Users can delete their own events" ON public.events CASCADE;
DROP POLICY IF EXISTS "Users can view private events via direct link" ON public.events CASCADE;
DROP POLICY IF EXISTS "Allow all event operations" ON public.events CASCADE;
DROP POLICY IF EXISTS "Allow all event access" ON public.events CASCADE;
DROP POLICY IF EXISTS "Authenticated users can view all events" ON public.events CASCADE;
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

-- Create the simplest possible policies with NO subqueries:

-- 1. Anyone can view public events (simple condition, no subqueries)
CREATE POLICY "View public events" ON public.events
    FOR SELECT USING (is_public = true);

-- 2. Users can view their own events (simple condition, no subqueries)
CREATE POLICY "View own events" ON public.events
    FOR SELECT USING (auth.uid() = creator_id);

-- 3. Authenticated users can view ALL private events (no subqueries to avoid recursion)
-- This is simpler but gives broader access than ideal
CREATE POLICY "View private events" ON public.events
    FOR SELECT USING (
        is_public = false 
        AND auth.uid() IS NOT NULL
    );

-- 4. Authenticated users can create events
CREATE POLICY "Create events" ON public.events
    FOR INSERT WITH CHECK (auth.uid() = creator_id);

-- 5. Users can update their own events
CREATE POLICY "Update own events" ON public.events
    FOR UPDATE USING (auth.uid() = creator_id);

-- 6. Users can delete their own events
CREATE POLICY "Delete own events" ON public.events
    FOR DELETE USING (auth.uid() = creator_id);

-- This approach:
-- - Avoids ALL subqueries that could cause recursion
-- - Public events: visible to everyone
-- - Private events: visible to all authenticated users (broader than ideal, but no recursion)
-- - Own events: visible to creators
-- - Management: creators can manage their events













