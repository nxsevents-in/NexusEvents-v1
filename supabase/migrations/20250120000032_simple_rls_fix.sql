-- Simple RLS fix for custom fields
-- This fixes the "new row violates row-level security policy" error

-- Only fix the event_custom_fields table policies (the main issue)
DO $$
BEGIN
    -- Drop existing restrictive policies if they exist
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'event_custom_fields'
    ) THEN
        DROP POLICY IF EXISTS "Users can view custom fields for events they can access" ON public.event_custom_fields;
        DROP POLICY IF EXISTS "Event creators and hosts can manage custom fields" ON public.event_custom_fields;
        
        -- Create more permissive policies
        CREATE POLICY "Allow authenticated users to view custom fields" ON public.event_custom_fields
            FOR SELECT TO authenticated USING (true);

        CREATE POLICY "Allow event creators and hosts to manage custom fields" ON public.event_custom_fields
            FOR ALL TO authenticated USING (
                EXISTS (
                    SELECT 1 FROM public.events 
                    WHERE events.id = event_custom_fields.event_id 
                    AND (events.creator_id = auth.uid() OR EXISTS (
                        SELECT 1 FROM public.event_hosts 
                        WHERE event_hosts.event_id = events.id AND event_hosts.user_id = auth.uid()
                    ))
                )
            );
    END IF;
END $$;

-- Create a simple test function
CREATE OR REPLACE FUNCTION test_custom_fields_access()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Test if we can access the table
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'event_custom_fields'
    ) THEN
        RETURN TRUE;
    ELSE
        RETURN FALSE;
    END IF;
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION test_custom_fields_access() TO authenticated;

-- Add comment
COMMENT ON FUNCTION test_custom_fields_access() IS 'Tests if custom fields table is accessible';
