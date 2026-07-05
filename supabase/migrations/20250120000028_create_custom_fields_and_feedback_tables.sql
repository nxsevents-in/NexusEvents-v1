-- Create missing custom fields and feedback forms tables
-- This fixes the "Could not find the 'display_order' column" and "Could not find the 'created_by' column" errors

-- Create event_custom_fields table
CREATE TABLE IF NOT EXISTS public.event_custom_fields (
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

-- Create event_custom_field_responses table
CREATE TABLE IF NOT EXISTS public.event_custom_field_responses (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    field_id UUID NOT NULL REFERENCES public.event_custom_fields(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    response_value TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(field_id, user_id)
);

-- Create feedback_forms table
CREATE TABLE IF NOT EXISTS public.feedback_forms (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    title TEXT NOT NULL DEFAULT 'Event Feedback',
    created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create feedback_questions table
CREATE TABLE IF NOT EXISTS public.feedback_questions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    form_id UUID NOT NULL REFERENCES public.feedback_forms(id) ON DELETE CASCADE,
    question_text TEXT NOT NULL,
    question_type TEXT NOT NULL CHECK (question_type IN ('text', 'mcq', 'checkbox')),
    options TEXT[] DEFAULT '{}',
    required BOOLEAN DEFAULT FALSE,
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create feedback_responses table
CREATE TABLE IF NOT EXISTS public.feedback_responses (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    form_id UUID NOT NULL REFERENCES public.feedback_forms(id) ON DELETE CASCADE,
    question_id UUID NOT NULL REFERENCES public.feedback_questions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    response_value TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(question_id, user_id)
);

-- Backfill columns when these tables were created by earlier partial/manual schema changes.
ALTER TABLE public.event_custom_fields
    ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.feedback_questions
    ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_event_custom_fields_event_id ON public.event_custom_fields(event_id);
CREATE INDEX IF NOT EXISTS idx_event_custom_fields_display_order ON public.event_custom_fields(event_id, display_order);
CREATE INDEX IF NOT EXISTS idx_event_custom_field_responses_event_id ON public.event_custom_field_responses(event_id);
CREATE INDEX IF NOT EXISTS idx_event_custom_field_responses_user_id ON public.event_custom_field_responses(user_id);
CREATE INDEX IF NOT EXISTS idx_feedback_forms_event_id ON public.feedback_forms(event_id);
CREATE INDEX IF NOT EXISTS idx_feedback_forms_created_by ON public.feedback_forms(created_by);
CREATE INDEX IF NOT EXISTS idx_feedback_questions_form_id ON public.feedback_questions(form_id);
CREATE INDEX IF NOT EXISTS idx_feedback_questions_display_order ON public.feedback_questions(form_id, display_order);
CREATE INDEX IF NOT EXISTS idx_feedback_responses_form_id ON public.feedback_responses(form_id);
CREATE INDEX IF NOT EXISTS idx_feedback_responses_user_id ON public.feedback_responses(user_id);

-- Enable RLS on all tables
ALTER TABLE public.event_custom_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_custom_field_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback_forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback_responses ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for event_custom_fields
CREATE POLICY "Users can view custom fields for events they can access" ON public.event_custom_fields
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.events 
            WHERE events.id = event_custom_fields.event_id 
            AND (events.is_public = true OR events.creator_id = auth.uid() OR EXISTS (
                SELECT 1 FROM public.event_hosts 
                WHERE event_hosts.event_id = events.id AND event_hosts.user_id = auth.uid()
            ))
        )
    );

CREATE POLICY "Event creators and hosts can manage custom fields" ON public.event_custom_fields
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.events 
            WHERE events.id = event_custom_fields.event_id 
            AND (events.creator_id = auth.uid() OR EXISTS (
                SELECT 1 FROM public.event_hosts 
                WHERE event_hosts.event_id = events.id AND event_hosts.user_id = auth.uid()
            ))
        )
    );

-- Create RLS policies for event_custom_field_responses
CREATE POLICY "Users can view their own custom field responses" ON public.event_custom_field_responses
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Event creators and hosts can view all custom field responses" ON public.event_custom_field_responses
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.events 
            WHERE events.id = event_custom_field_responses.event_id 
            AND (events.creator_id = auth.uid() OR EXISTS (
                SELECT 1 FROM public.event_hosts 
                WHERE event_hosts.event_id = events.id AND event_hosts.user_id = auth.uid()
            ))
        )
    );

CREATE POLICY "Users can insert their own custom field responses" ON public.event_custom_field_responses
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own custom field responses" ON public.event_custom_field_responses
    FOR UPDATE USING (auth.uid() = user_id);

-- Create RLS policies for feedback_forms
CREATE POLICY "Users can view feedback forms for events they can access" ON public.feedback_forms
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.events 
            WHERE events.id = feedback_forms.event_id 
            AND (events.is_public = true OR events.creator_id = auth.uid() OR EXISTS (
                SELECT 1 FROM public.event_hosts 
                WHERE event_hosts.event_id = events.id AND event_hosts.user_id = auth.uid()
            ))
        )
    );

CREATE POLICY "Event creators and hosts can manage feedback forms" ON public.feedback_forms
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.events 
            WHERE events.id = feedback_forms.event_id 
            AND (events.creator_id = auth.uid() OR EXISTS (
                SELECT 1 FROM public.event_hosts 
                WHERE event_hosts.event_id = events.id AND event_hosts.user_id = auth.uid()
            ))
        )
    );

-- Create RLS policies for feedback_questions
CREATE POLICY "Users can view feedback questions for accessible events" ON public.feedback_questions
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.feedback_forms ff
            JOIN public.events e ON e.id = ff.event_id
            WHERE ff.id = feedback_questions.form_id 
            AND (e.is_public = true OR e.creator_id = auth.uid() OR EXISTS (
                SELECT 1 FROM public.event_hosts 
                WHERE event_hosts.event_id = e.id AND event_hosts.user_id = auth.uid()
            ))
        )
    );

CREATE POLICY "Event creators and hosts can manage feedback questions" ON public.feedback_questions
    FOR ALL USING (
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

-- Create RLS policies for feedback_responses
CREATE POLICY "Users can view their own feedback responses" ON public.feedback_responses
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Event creators and hosts can view all feedback responses" ON public.feedback_responses
    FOR SELECT USING (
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

CREATE POLICY "Users can insert their own feedback responses" ON public.feedback_responses
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own feedback responses" ON public.feedback_responses
    FOR UPDATE USING (auth.uid() = user_id);

-- Create triggers for updated_at timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_event_custom_fields_updated_at
    BEFORE UPDATE ON public.event_custom_fields
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_event_custom_field_responses_updated_at
    BEFORE UPDATE ON public.event_custom_field_responses
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_feedback_forms_updated_at
    BEFORE UPDATE ON public.feedback_forms
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_feedback_questions_updated_at
    BEFORE UPDATE ON public.feedback_questions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_feedback_responses_updated_at
    BEFORE UPDATE ON public.feedback_responses
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Add comments
COMMENT ON TABLE public.event_custom_fields IS 'Custom fields for event registration forms';
COMMENT ON TABLE public.event_custom_field_responses IS 'User responses to custom fields';
COMMENT ON TABLE public.feedback_forms IS 'Feedback forms for events';
COMMENT ON TABLE public.feedback_questions IS 'Questions in feedback forms';
COMMENT ON TABLE public.feedback_responses IS 'User responses to feedback questions';
