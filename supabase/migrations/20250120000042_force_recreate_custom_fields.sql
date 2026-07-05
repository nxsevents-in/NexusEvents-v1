-- Force recreate custom fields tables with exact structure
-- This migration will completely recreate the tables to ensure they match the code expectations

-- Drop all existing tables and related objects
DROP TABLE IF EXISTS public.event_custom_field_responses CASCADE;
DROP TABLE IF EXISTS public.event_custom_fields CASCADE;
DROP TABLE IF EXISTS public.custom_field_responses CASCADE;
DROP TABLE IF EXISTS public.custom_fields CASCADE;

-- Recreate event_custom_fields table with exact structure
CREATE TABLE public.event_custom_fields (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    field_title TEXT NOT NULL,
    field_type TEXT NOT NULL CHECK (field_type IN ('text', 'email', 'phone', 'number', 'textarea', 'select')),
    is_required BOOLEAN DEFAULT FALSE,
    field_options TEXT[],
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Recreate event_custom_field_responses table with exact structure
CREATE TABLE public.event_custom_field_responses (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    field_id UUID NOT NULL REFERENCES public.event_custom_fields(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    response_value TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(field_id, user_id)
);

-- Create indexes
CREATE INDEX idx_event_custom_fields_event_id ON public.event_custom_fields(event_id);
CREATE INDEX idx_event_custom_fields_display_order ON public.event_custom_fields(event_id, display_order);
CREATE INDEX idx_event_custom_field_responses_event_id ON public.event_custom_field_responses(event_id);
CREATE INDEX idx_event_custom_field_responses_user_id ON public.event_custom_field_responses(user_id);
CREATE INDEX idx_event_custom_field_responses_field_id ON public.event_custom_field_responses(field_id);

-- Enable RLS
ALTER TABLE public.event_custom_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_custom_field_responses ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for event_custom_fields
CREATE POLICY "Allow authenticated users to view custom fields" ON public.event_custom_fields
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "Allow event creators to manage custom fields" ON public.event_custom_fields
    FOR ALL TO authenticated USING (
        EXISTS (
            SELECT 1 FROM public.events 
            WHERE events.id = event_custom_fields.event_id 
            AND events.creator_id = auth.uid()
        )
    );

-- Create RLS policies for event_custom_field_responses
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

-- Create triggers
CREATE TRIGGER update_event_custom_fields_updated_at
    BEFORE UPDATE ON public.event_custom_fields
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_event_custom_field_responses_updated_at
    BEFORE UPDATE ON public.event_custom_field_responses
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Add comments
COMMENT ON TABLE public.event_custom_fields IS 'Custom fields for events';
COMMENT ON TABLE public.event_custom_field_responses IS 'User responses to custom fields';
