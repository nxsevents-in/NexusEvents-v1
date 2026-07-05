-- Create table for additional event certificates (special awards, etc.)
CREATE TABLE IF NOT EXISTS public.event_additional_certificates (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    certificate_name TEXT NOT NULL DEFAULT 'Certificate',
    certificate_url TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS
ALTER TABLE public.event_additional_certificates ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Event creators can manage additional certificates" ON public.event_additional_certificates
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.events
            WHERE events.id = event_additional_certificates.event_id
            AND events.creator_id = auth.uid()
        )
    );

CREATE POLICY "Anyone can view additional certificates" ON public.event_additional_certificates
    FOR SELECT USING (true);
