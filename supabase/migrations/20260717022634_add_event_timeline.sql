-- PRD-5 — Live Event Timeline (Agenda / Run-of-Show)
-- Adds an optional, ordered list of timeline segments per event.
-- "Live" state is derived on the client; no server-side live state here.

CREATE TABLE public.event_timeline_items (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    speaker_name TEXT,
    speaker_avatar_url TEXT,
    start_time TIMESTAMP WITH TIME ZONE,
    end_time TIMESTAMP WITH TIME ZONE,
    display_order INTEGER NOT NULL DEFAULT 0,
    segment_type TEXT NOT NULL DEFAULT 'session'
        CHECK (segment_type IN ('session', 'break', 'speaker', 'other')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes (mirror event_custom_fields ordering convention)
CREATE INDEX idx_event_timeline_items_event_id ON public.event_timeline_items(event_id);
CREATE INDEX idx_event_timeline_items_display_order ON public.event_timeline_items(event_id, display_order);

-- Enable RLS
ALTER TABLE public.event_timeline_items ENABLE ROW LEVEL SECURITY;

-- RLS policies mirror event_custom_fields:
--   - anyone authenticated may read (matches "readable by anyone who can read the event")
--   - only the event creator or a host may write
CREATE POLICY "Allow authenticated users to view timeline items" ON public.event_timeline_items
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "Allow event creators and hosts to manage timeline items" ON public.event_timeline_items
    FOR ALL TO authenticated USING (
        EXISTS (
            SELECT 1 FROM public.events
            WHERE events.id = event_timeline_items.event_id
            AND (events.creator_id = auth.uid() OR EXISTS (
                SELECT 1 FROM public.event_hosts
                WHERE event_hosts.event_id = events.id AND event_hosts.user_id = auth.uid()
            ))
        )
    );

-- Keep updated_at fresh (reuses the shared trigger fn used across the schema)
CREATE TRIGGER update_event_timeline_items_updated_at
    BEFORE UPDATE ON public.event_timeline_items
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Comments
COMMENT ON TABLE public.event_timeline_items IS 'Ordered run-of-show segments for an event (PRD-5). Live state is derived client-side.';
COMMENT ON COLUMN public.event_timeline_items.start_time IS 'Absolute start; NULL = unscheduled/TBD (rendered in manual order, no live treatment).';
COMMENT ON COLUMN public.event_timeline_items.end_time IS 'Optional; used with start_time to detect the "now" segment and duration.';
COMMENT ON COLUMN public.event_timeline_items.display_order IS 'Manual ordering; ties broken by start_time.';
COMMENT ON COLUMN public.event_timeline_items.segment_type IS 'session | break | speaker | other — drives icon/styling.';
