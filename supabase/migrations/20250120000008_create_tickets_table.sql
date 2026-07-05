-- Create tickets table
-- The application is trying to use tickets table but it doesn't exist in the database

-- Create tickets table
CREATE TABLE IF NOT EXISTS public.tickets (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    event_id UUID REFERENCES public.events(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    attendee_id UUID REFERENCES public.event_attendees(id) ON DELETE CASCADE NOT NULL,
    ticket_id TEXT NOT NULL,
    qr_value TEXT,
    is_valid BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_tickets_event_id ON public.tickets(event_id);
CREATE INDEX IF NOT EXISTS idx_tickets_user_id ON public.tickets(user_id);
CREATE INDEX IF NOT EXISTS idx_tickets_attendee_id ON public.tickets(attendee_id);
CREATE INDEX IF NOT EXISTS idx_tickets_ticket_id ON public.tickets(ticket_id);
CREATE INDEX IF NOT EXISTS idx_tickets_is_valid ON public.tickets(is_valid);

-- Enable Row Level Security
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;

-- RLS Policies for tickets
-- Users can view their own tickets
CREATE POLICY "Users can view their own tickets" ON public.tickets
    FOR SELECT USING (auth.uid() = user_id);

-- Event creators can view all tickets for their events
CREATE POLICY "Event creators can view event tickets" ON public.tickets
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.events 
            WHERE events.id = tickets.event_id 
            AND events.creator_id = auth.uid()
        )
    );

-- Users can create tickets for their own registrations
CREATE POLICY "Users can create tickets for their registrations" ON public.tickets
    FOR INSERT WITH CHECK (
        auth.uid() = user_id AND
        EXISTS (
            SELECT 1 FROM public.event_attendees 
            WHERE event_attendees.id = tickets.attendee_id 
            AND event_attendees.user_id = auth.uid()
        )
    );

-- Users can update their own tickets
CREATE POLICY "Users can update their own tickets" ON public.tickets
    FOR UPDATE USING (auth.uid() = user_id);

-- Event creators can update tickets for their events
CREATE POLICY "Event creators can update event tickets" ON public.tickets
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.events 
            WHERE events.id = tickets.event_id 
            AND events.creator_id = auth.uid()
        )
    );

-- Add updated_at trigger
CREATE TRIGGER update_tickets_updated_at
    BEFORE UPDATE ON public.tickets
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Add comments
COMMENT ON TABLE public.tickets IS 'QR code tickets for event attendees';
COMMENT ON COLUMN public.tickets.event_id IS 'Reference to the event';
COMMENT ON COLUMN public.tickets.user_id IS 'Reference to the user who owns the ticket';
COMMENT ON COLUMN public.tickets.attendee_id IS 'Reference to the event_attendees record';
COMMENT ON COLUMN public.tickets.ticket_id IS 'Unique ticket identifier';
COMMENT ON COLUMN public.tickets.qr_value IS 'QR code data for the ticket';
COMMENT ON COLUMN public.tickets.is_valid IS 'Whether the ticket is valid for entry';
