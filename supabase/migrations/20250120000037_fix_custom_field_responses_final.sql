-- Fix custom field responses table to match what the code expects
-- The code expects 'event_custom_field_responses' table

-- Drop both possible table names to start fresh
DROP TABLE IF EXISTS public.event_custom_field_responses CASCADE;
DROP TABLE IF EXISTS public.custom_field_responses CASCADE;

-- Create the correct table with the name the code expects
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

-- Create indexes for better performance
CREATE INDEX idx_event_custom_field_responses_event_id ON public.event_custom_field_responses(event_id);
CREATE INDEX idx_event_custom_field_responses_user_id ON public.event_custom_field_responses(user_id);
CREATE INDEX idx_event_custom_field_responses_field_id ON public.event_custom_field_responses(field_id);

-- Enable RLS
ALTER TABLE public.event_custom_field_responses ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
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

-- Create trigger for updated_at
CREATE TRIGGER update_event_custom_field_responses_updated_at
    BEFORE UPDATE ON public.event_custom_field_responses
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Add comment
COMMENT ON TABLE public.event_custom_field_responses IS 'User responses to custom fields';
