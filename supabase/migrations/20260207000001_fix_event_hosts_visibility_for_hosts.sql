-- COMPLETE FIX: Update event_hosts RLS policy to allow hosts to see other hosts
-- This replaces the previous restrictive policy

-- Step 1: Drop ALL existing policies on event_hosts
DROP POLICY IF EXISTS "Users can view hosts for events they can access" ON public.event_hosts;
DROP POLICY IF EXISTS "Event creators can manage hosts" ON public.event_hosts;
DROP POLICY IF EXISTS "Hosts can view themselves" ON public.event_hosts;
DROP POLICY IF EXISTS "Hosts with manage_hosts permission can manage hosts" ON public.event_hosts;

-- Step 2: Create new SELECT policy that allows:
-- - Anyone to view hosts for PUBLIC events
-- - Event creators to view all hosts for their events
-- - Hosts to view all hosts for events they're hosting
CREATE POLICY "event_hosts_select_policy" ON public.event_hosts
    FOR SELECT TO authenticated USING (
        -- Case 1: Event is public - anyone can see hosts
        EXISTS (
            SELECT 1 FROM public.events 
            WHERE events.id = event_hosts.event_id 
            AND events.is_public = true
        )
        OR
        -- Case 2: User is the event creator - can see all hosts
        EXISTS (
            SELECT 1 FROM public.events 
            WHERE events.id = event_hosts.event_id 
            AND events.creator_id = auth.uid()
        )
        OR
        -- Case 3: User is a host of this event - can see all other hosts
        EXISTS (
            SELECT 1 FROM public.event_hosts AS my_host_record
            WHERE my_host_record.event_id = event_hosts.event_id
            AND my_host_record.user_id = auth.uid()
        )
    );

-- Step 3: Create INSERT/UPDATE/DELETE policy for event creators only
CREATE POLICY "event_hosts_manage_policy" ON public.event_hosts
    FOR ALL TO authenticated USING (
        -- Only event creators can manage hosts
        EXISTS (
            SELECT 1 FROM public.events 
            WHERE events.id = event_hosts.event_id 
            AND events.creator_id = auth.uid()
        )
    )
    WITH CHECK (
        -- Only event creators can add hosts
        EXISTS (
            SELECT 1 FROM public.events 
            WHERE events.id = event_hosts.event_id 
            AND events.creator_id = auth.uid()
        )
    );

-- Step 4: Add helpful comments
COMMENT ON POLICY "event_hosts_select_policy" ON public.event_hosts IS 
    'Allows viewing hosts for: 1) public events, 2) events you created, 3) events you are hosting';

COMMENT ON POLICY "event_hosts_manage_policy" ON public.event_hosts IS 
    'Only event creators can add/remove/update hosts';

-- Step 5: Verify RLS is enabled
ALTER TABLE public.event_hosts ENABLE ROW LEVEL SECURITY;
