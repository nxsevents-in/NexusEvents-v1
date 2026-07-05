CREATE TABLE IF NOT EXISTS public.event_certificates (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE UNIQUE,
    template_url TEXT NOT NULL,
    name_x NUMERIC NOT NULL DEFAULT 50,
    name_y NUMERIC NOT NULL DEFAULT 50,
    name_width NUMERIC NOT NULL DEFAULT 30,
    name_height NUMERIC NOT NULL DEFAULT 10,
    font_size NUMERIC NOT NULL DEFAULT 24,
    font_color TEXT NOT NULL DEFAULT '#000000',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.event_certificates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Event creators can insert certificates" ON public.event_certificates
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.events
            WHERE events.id = event_certificates.event_id
            AND events.creator_id = auth.uid()
        )
    );

CREATE POLICY "Event creators can update certificates" ON public.event_certificates
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.events
            WHERE events.id = event_certificates.event_id
            AND events.creator_id = auth.uid()
        )
    );

CREATE POLICY "Anyone can view event certificates" ON public.event_certificates
    FOR SELECT USING (true);
