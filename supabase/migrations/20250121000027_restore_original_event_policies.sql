-- Restore original event RLS policies
-- This reverts all changes back to the original state

-- Drop any existing policies that might have been created
DROP POLICY IF EXISTS "Public events visible to all" ON public.events;
DROP POLICY IF EXISTS "Authenticated users can view any event" ON public.events;
DROP POLICY IF EXISTS "Allow all event access" ON public.events;
DROP POLICY IF EXISTS "Anyone can view public events" ON public.events;
DROP POLICY IF EXISTS "Users can view their own events" ON public.events;
DROP POLICY IF EXISTS "Authenticated users can view private events via direct link" ON public.events;
DROP POLICY IF EXISTS "Users can create events" ON public.events;
DROP POLICY IF EXISTS "Users can update their own events" ON public.events;
DROP POLICY IF EXISTS "Users can delete their own events" ON public.events;

-- Restore original policies from base schema
CREATE POLICY "Anyone can view public events" ON public.events
    FOR SELECT USING (is_public = true);

CREATE POLICY "Users can view their own events" ON public.events
    FOR SELECT USING (auth.uid() = creator_id);

CREATE POLICY "Users can create events" ON public.events
    FOR INSERT WITH CHECK (auth.uid() = creator_id);

CREATE POLICY "Users can update their own events" ON public.events
    FOR UPDATE USING (auth.uid() = creator_id);

CREATE POLICY "Users can delete their own events" ON public.events
    FOR DELETE USING (auth.uid() = creator_id);

-- Drop the function that was created for private event access
DROP FUNCTION IF EXISTS public.check_private_event_access(UUID, UUID);













