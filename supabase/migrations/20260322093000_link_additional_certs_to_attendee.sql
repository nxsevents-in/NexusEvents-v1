-- Add attendee_id to event_additional_certificates to link specifically to a registration
ALTER TABLE public.event_additional_certificates 
ADD COLUMN IF NOT EXISTS attendee_id UUID REFERENCES public.event_attendees(id) ON DELETE CASCADE;

-- Update RLS policies to allow attendees to see their own additional certificates
CREATE POLICY "Attendees can view their own additional certificates" ON public.event_additional_certificates
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.event_attendees
            WHERE event_attendees.id = event_additional_certificates.attendee_id
            AND event_attendees.user_id = auth.uid()
        )
    );
