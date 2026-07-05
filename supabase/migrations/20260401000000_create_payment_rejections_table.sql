-- Create payment_rejections table to maintain history of rejected payments
-- even if the attendee record is deleted/cancelled
CREATE TABLE IF NOT EXISTS public.payment_rejections (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    event_id UUID REFERENCES public.events(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    rejected_by UUID REFERENCES auth.users(id),
    rejected_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    screenshot_url TEXT,
    amount DECIMAL(10,2),
    ai_confidence_score DECIMAL(3,2),
    ai_validation_reason TEXT,
    ai_validation_result JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.payment_rejections ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their own rejections" ON public.payment_rejections
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Event hosts can view rejections for their events" ON public.payment_rejections
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.events 
            WHERE events.id = payment_rejections.event_id 
            AND events.creator_id = auth.uid()
        )
        OR EXISTS (
            SELECT 1 FROM public.event_hosts 
            WHERE event_hosts.event_id = payment_rejections.event_id 
            AND event_hosts.user_id = auth.uid()
        )
    );

-- Index for performance
CREATE INDEX IF NOT EXISTS idx_payment_rejections_event_id ON public.payment_rejections(event_id);
CREATE INDEX IF NOT EXISTS idx_payment_rejections_user_id ON public.payment_rejections(user_id);

-- INSERT Policies
CREATE POLICY "Event hosts can insert rejections" ON public.payment_rejections
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.events 
            WHERE events.id = payment_rejections.event_id 
            AND events.creator_id = auth.uid()
        )
        OR EXISTS (
            SELECT 1 FROM public.event_hosts 
            WHERE event_hosts.event_id = payment_rejections.event_id 
            AND event_hosts.user_id = auth.uid()
        )
    );
