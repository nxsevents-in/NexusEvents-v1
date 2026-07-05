-- Recreate event_custom_fields table with correct structure
-- This fixes the field_name vs field_title column mismatch

-- Drop the existing table if it has wrong structure
DROP TABLE IF EXISTS public.event_custom_fields CASCADE;

-- Recreate the table with correct structure
CREATE TABLE public.event_custom_fields (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    field_title TEXT NOT NULL,
    field_type TEXT NOT NULL CHECK (field_type IN ('text', 'email', 'phone', 'number', 'textarea', 'select')),
    is_required BOOLEAN DEFAULT FALSE,
    field_options TEXT[] DEFAULT '{}',
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes
CREATE INDEX idx_event_custom_fields_event_id ON public.event_custom_fields(event_id);
CREATE INDEX idx_event_custom_fields_display_order ON public.event_custom_fields(event_id, display_order);

-- Enable RLS
ALTER TABLE public.event_custom_fields ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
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

-- Create trigger for updated_at
CREATE TRIGGER update_event_custom_fields_updated_at
    BEFORE UPDATE ON public.event_custom_fields
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Add comments
COMMENT ON TABLE public.event_custom_fields IS 'Custom fields for event registration forms';
COMMENT ON COLUMN public.event_custom_fields.field_title IS 'Title/label of the custom field';
COMMENT ON COLUMN public.event_custom_fields.field_type IS 'Type of the custom field';
COMMENT ON COLUMN public.event_custom_fields.is_required IS 'Whether the field is required';
COMMENT ON COLUMN public.event_custom_fields.field_options IS 'Options for select fields';
COMMENT ON COLUMN public.event_custom_fields.display_order IS 'Order in which fields are displayed';
