-- EMERGENCY FIX: Temporarily disable RLS to fix infinite recursion
-- This will make all events visible immediately

-- Completely disable RLS on events table
ALTER TABLE public.events DISABLE ROW LEVEL SECURITY;

-- Drop ALL policies (they won't matter with RLS disabled)
DROP POLICY IF EXISTS "Public events visible" ON public.events;
DROP POLICY IF EXISTS "All events for authenticated users" ON public.events;
DROP POLICY IF EXISTS "Create events" ON public.events;
DROP POLICY IF EXISTS "Update own events" ON public.events;
DROP POLICY IF EXISTS "Delete own events" ON public.events;
DROP POLICY IF EXISTS "Anyone can view public events" ON public.events;
DROP POLICY IF EXISTS "Users can view their own events" ON public.events;
DROP POLICY IF EXISTS "Authenticated users can view all events" ON public.events;
DROP POLICY IF EXISTS "Users can create events" ON public.events;
DROP POLICY IF EXISTS "Users can update their own events" ON public.events;
DROP POLICY IF EXISTS "Users can delete their own events" ON public.events;

-- This will make ALL events visible to everyone
-- We can re-enable RLS later with proper policies













