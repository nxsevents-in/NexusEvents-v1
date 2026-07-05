-- Fix explore page events loading - NO RECURSION
-- Simple, non-recursive policies to prevent infinite recursion

-- Drop ALL existing policies to prevent conflicts
DROP POLICY IF EXISTS "Anyone can view public events" ON public.events;
DROP POLICY IF EXISTS "Users can view their own events" ON public.events;
DROP POLICY IF EXISTS "Authenticated users can view all events" ON public.events;
DROP POLICY IF EXISTS "Users can create events" ON public.events;
DROP POLICY IF EXISTS "Users can update their own events" ON public.events;
DROP POLICY IF EXISTS "Users can delete their own events" ON public.events;

-- Create simple, non-recursive policies
-- 1. Allow anyone to view public events (no recursion)
CREATE POLICY "Public events visible" ON public.events
    FOR SELECT USING (is_public = true);

-- 2. Allow authenticated users to view all events (no recursion)
CREATE POLICY "All events for authenticated users" ON public.events
    FOR SELECT USING (auth.uid() IS NOT NULL);

-- 3. Management policies (no recursion)
CREATE POLICY "Create events" ON public.events
    FOR INSERT WITH CHECK (auth.uid() = creator_id);

CREATE POLICY "Update own events" ON public.events
    FOR UPDATE USING (auth.uid() = creator_id);

CREATE POLICY "Delete own events" ON public.events
    FOR DELETE USING (auth.uid() = creator_id);
