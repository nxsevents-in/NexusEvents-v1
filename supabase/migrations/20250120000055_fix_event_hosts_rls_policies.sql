-- Fix RLS policies for event_hosts table
-- This ensures users can read hosts for events they have access to

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view hosts for events they can access" ON public.event_hosts;
DROP POLICY IF EXISTS "Event creators can manage hosts" ON public.event_hosts;
DROP POLICY IF EXISTS "Hosts can view themselves" ON public.event_hosts;
DROP POLICY IF EXISTS "Hosts with manage_hosts permission can manage hosts" ON public.event_hosts;

-- Create new RLS policies for event_hosts (avoiding recursion)
CREATE POLICY "Users can view hosts for events they can access" ON public.event_hosts
    FOR SELECT TO authenticated USING (
        -- Users can view hosts if they can view the event
        EXISTS (
            SELECT 1 FROM public.events 
            WHERE events.id = event_hosts.event_id 
            AND (
                events.is_public = true 
                OR events.creator_id = auth.uid()
            )
        )
    );

CREATE POLICY "Event creators can manage hosts" ON public.event_hosts
    FOR ALL TO authenticated USING (
        EXISTS (
            SELECT 1 FROM public.events 
            WHERE events.id = event_hosts.event_id 
            AND events.creator_id = auth.uid()
        )
    );

-- Add comment
COMMENT ON TABLE public.event_hosts IS 'Event hosts with proper RLS policies for access control';
