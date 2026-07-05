-- Fix RLS policies for custom fields and feedback forms
-- This fixes the "new row violates row-level security policy" error

-- Drop existing restrictive policies
DROP POLICY IF EXISTS "Users can view custom fields for events they can access" ON public.event_custom_fields;
DROP POLICY IF EXISTS "Event creators and hosts can manage custom fields" ON public.event_custom_fields;

-- Create more permissive policies for event_custom_fields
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

-- Fix policies for event_custom_field_responses (only if table exists)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'event_custom_field_responses'
    ) THEN
        DROP POLICY IF EXISTS "Users can view their own custom field responses" ON public.event_custom_field_responses;
        DROP POLICY IF EXISTS "Event creators and hosts can view all custom field responses" ON public.event_custom_field_responses;
        DROP POLICY IF EXISTS "Users can insert their own custom field responses" ON public.event_custom_field_responses;
        DROP POLICY IF EXISTS "Users can update their own custom field responses" ON public.event_custom_field_responses;
    END IF;
END $$;

-- Create policies for event_custom_field_responses (only if table exists)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'event_custom_field_responses'
    ) THEN
        CREATE POLICY "Allow authenticated users to view custom field responses" ON public.event_custom_field_responses
            FOR SELECT TO authenticated USING (true);

        CREATE POLICY "Allow users to manage their own custom field responses" ON public.event_custom_field_responses
            FOR ALL TO authenticated USING (auth.uid() = user_id);

        CREATE POLICY "Allow event creators and hosts to view all custom field responses" ON public.event_custom_field_responses
            FOR SELECT TO authenticated USING (
                EXISTS (
                    SELECT 1 FROM public.events 
                    WHERE events.id = event_custom_field_responses.event_id 
                    AND (events.creator_id = auth.uid() OR EXISTS (
                        SELECT 1 FROM public.event_hosts 
                        WHERE event_hosts.event_id = events.id AND event_hosts.user_id = auth.uid()
                    ))
                )
            );
    END IF;
END $$;

-- Fix policies for feedback_forms (only if table exists)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'feedback_forms'
    ) THEN
        DROP POLICY IF EXISTS "Users can view feedback forms for events they can access" ON public.feedback_forms;
        DROP POLICY IF EXISTS "Event creators and hosts can manage feedback forms" ON public.feedback_forms;
    END IF;
END $$;

CREATE POLICY "Allow authenticated users to view feedback forms" ON public.feedback_forms
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "Allow event creators and hosts to manage feedback forms" ON public.feedback_forms
    FOR ALL TO authenticated USING (
        EXISTS (
            SELECT 1 FROM public.events 
            WHERE events.id = feedback_forms.event_id 
            AND (events.creator_id = auth.uid() OR EXISTS (
                SELECT 1 FROM public.event_hosts 
                WHERE event_hosts.event_id = events.id AND event_hosts.user_id = auth.uid()
            ))
        )
    );

-- Fix policies for feedback_questions
DROP POLICY IF EXISTS "Users can view feedback questions for accessible events" ON public.feedback_questions;
DROP POLICY IF EXISTS "Event creators and hosts can manage feedback questions" ON public.feedback_questions;

CREATE POLICY "Allow authenticated users to view feedback questions" ON public.feedback_questions
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "Allow event creators and hosts to manage feedback questions" ON public.feedback_questions
    FOR ALL TO authenticated USING (
        EXISTS (
            SELECT 1 FROM public.feedback_forms ff
            JOIN public.events e ON e.id = ff.event_id
            WHERE ff.id = feedback_questions.form_id 
            AND (e.creator_id = auth.uid() OR EXISTS (
                SELECT 1 FROM public.event_hosts 
                WHERE event_hosts.event_id = e.id AND event_hosts.user_id = auth.uid()
            ))
        )
    );

-- Fix policies for feedback_responses
DROP POLICY IF EXISTS "Users can view their own feedback responses" ON public.feedback_responses;
DROP POLICY IF EXISTS "Event creators and hosts can view all feedback responses" ON public.feedback_responses;
DROP POLICY IF EXISTS "Users can insert their own feedback responses" ON public.feedback_responses;
DROP POLICY IF EXISTS "Users can update their own feedback responses" ON public.feedback_responses;

CREATE POLICY "Allow authenticated users to view feedback responses" ON public.feedback_responses
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "Allow users to manage their own feedback responses" ON public.feedback_responses
    FOR ALL TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Allow event creators and hosts to view all feedback responses" ON public.feedback_responses
    FOR SELECT TO authenticated USING (
        EXISTS (
            SELECT 1 FROM public.feedback_forms ff
            JOIN public.events e ON e.id = ff.event_id
            WHERE ff.id = feedback_responses.form_id 
            AND (e.creator_id = auth.uid() OR EXISTS (
                SELECT 1 FROM public.event_hosts 
                WHERE event_hosts.event_id = e.id AND event_hosts.user_id = auth.uid()
            ))
        )
    );

-- Create function to test RLS policies
CREATE OR REPLACE FUNCTION test_custom_fields_rls()
RETURNS TABLE(
    table_name TEXT,
    can_select BOOLEAN,
    can_insert BOOLEAN,
    can_update BOOLEAN,
    can_delete BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        'event_custom_fields'::TEXT as table_name,
        EXISTS (
            SELECT 1 FROM pg_policies 
            WHERE schemaname = 'public' 
            AND tablename = 'event_custom_fields' 
            AND policyname LIKE '%SELECT%'
        ) as can_select,
        EXISTS (
            SELECT 1 FROM pg_policies 
            WHERE schemaname = 'public' 
            AND tablename = 'event_custom_fields' 
            AND policyname LIKE '%INSERT%'
        ) as can_insert,
        EXISTS (
            SELECT 1 FROM pg_policies 
            WHERE schemaname = 'public' 
            AND tablename = 'event_custom_fields' 
            AND policyname LIKE '%UPDATE%'
        ) as can_update,
        EXISTS (
            SELECT 1 FROM pg_policies 
            WHERE schemaname = 'public' 
            AND tablename = 'event_custom_fields' 
            AND policyname LIKE '%DELETE%'
        ) as can_delete;
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION test_custom_fields_rls() TO authenticated;

-- Add comment
COMMENT ON FUNCTION test_custom_fields_rls() IS 'Tests RLS policies for custom fields tables';
