-- Fix RLS policies for event_attendees table to ensure proper deletion
-- This ensures users can cancel their own registrations

-- Drop existing policies that might be blocking deletion
DROP POLICY IF EXISTS "Users can view their own registrations" ON public.event_attendees;
DROP POLICY IF EXISTS "Event creators can view all attendees" ON public.event_attendees;
DROP POLICY IF EXISTS "Users can register for events" ON public.event_attendees;
DROP POLICY IF EXISTS "Users can update their own registrations" ON public.event_attendees;
DROP POLICY IF EXISTS "Users can delete their own registrations" ON public.event_attendees;

-- Recreate policies with proper permissions
CREATE POLICY "Users can view their own registrations" ON public.event_attendees
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Event creators can view all attendees" ON public.event_attendees
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.events 
            WHERE events.id = event_attendees.event_id 
            AND events.creator_id = auth.uid()
        )
    );

CREATE POLICY "Users can register for events" ON public.event_attendees
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own registrations" ON public.event_attendees
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own registrations" ON public.event_attendees
    FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Event creators can delete any registration" ON public.event_attendees
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM public.events 
            WHERE events.id = event_attendees.event_id 
            AND events.creator_id = auth.uid()
        )
    );

-- Also fix tickets table policies if it exists
DO $$
BEGIN
    IF EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'tickets') THEN
        -- Drop existing ticket policies
        DROP POLICY IF EXISTS "Users can view their own tickets" ON public.tickets;
        DROP POLICY IF EXISTS "Event creators can view event tickets" ON public.tickets;
        DROP POLICY IF EXISTS "Users can create tickets for their registrations" ON public.tickets;
        DROP POLICY IF EXISTS "Users can update their own tickets" ON public.tickets;
        DROP POLICY IF EXISTS "Event creators can update event tickets" ON public.tickets;
        DROP POLICY IF EXISTS "Users can delete their own tickets" ON public.tickets;
        DROP POLICY IF EXISTS "Event creators can delete event tickets" ON public.tickets;
        
        -- Recreate ticket policies
        CREATE POLICY "Users can view their own tickets" ON public.tickets
            FOR SELECT USING (auth.uid() = user_id);

        CREATE POLICY "Event creators can view event tickets" ON public.tickets
            FOR SELECT USING (
                EXISTS (
                    SELECT 1 FROM public.events 
                    WHERE events.id = tickets.event_id 
                    AND events.creator_id = auth.uid()
                )
            );

        CREATE POLICY "Users can create tickets for their registrations" ON public.tickets
            FOR INSERT WITH CHECK (
                auth.uid() = user_id AND
                EXISTS (
                    SELECT 1 FROM public.event_attendees 
                    WHERE event_attendees.id = tickets.attendee_id 
                    AND event_attendees.user_id = auth.uid()
                )
            );

        CREATE POLICY "Users can update their own tickets" ON public.tickets
            FOR UPDATE USING (auth.uid() = user_id);

        CREATE POLICY "Event creators can update event tickets" ON public.tickets
            FOR UPDATE USING (
                EXISTS (
                    SELECT 1 FROM public.events 
                    WHERE events.id = tickets.event_id 
                    AND events.creator_id = auth.uid()
                )
            );

        CREATE POLICY "Users can delete their own tickets" ON public.tickets
            FOR DELETE USING (auth.uid() = user_id);

        CREATE POLICY "Event creators can delete event tickets" ON public.tickets
            FOR DELETE USING (
                EXISTS (
                    SELECT 1 FROM public.events 
                    WHERE events.id = tickets.event_id 
                    AND events.creator_id = auth.uid()
                )
            );
    END IF;
END $$;
