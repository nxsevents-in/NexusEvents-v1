-- Create payment_history table to store archival logs for all payment terminal states
-- (both approvals and rejections) even if attendee record is later deleted/cancelled.

CREATE TABLE IF NOT EXISTS public.payment_history (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    event_id UUID REFERENCES public.events(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('verified', 'rejected')),
    processed_by UUID REFERENCES auth.users(id),
    occurred_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    screenshot_url TEXT,
    amount DECIMAL(10,2),
    ai_confidence_score DECIMAL(3,2),
    ai_validation_reason TEXT,
    ai_validation_result JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Migrating data from payment_rejections to payment_history
DO $$
BEGIN
    IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'payment_rejections') THEN
        INSERT INTO public.payment_history (
            id, event_id, user_id, status, processed_by, occurred_at, 
            screenshot_url, amount, ai_confidence_score, 
            ai_validation_reason, ai_validation_result, created_at
        )
        SELECT 
            id, event_id, user_id, 'rejected' as status, rejected_by as processed_by, rejected_at as occurred_at,
            screenshot_url, amount, ai_confidence_score,
            ai_validation_reason, ai_validation_result, created_at
        FROM public.payment_rejections;
    END IF;

    -- Also seed current verified/rejected attendees from event_attendees table 
    -- into history so they don't disappear if they cancel/unregister now.
    INSERT INTO public.payment_history (
        event_id, user_id, status, processed_by, occurred_at, 
        screenshot_url, amount, ai_confidence_score, 
        ai_validation_reason, ai_validation_result, created_at
    )
    SELECT 
        event_id, user_id, payment_status as status, payment_verified_by as processed_by, 
        COALESCE(payment_verified_at, created_at) as occurred_at,
        payment_screenshot_url as screenshot_url,
        (ai_validation_result->>'finalPrice')::DECIMAL as amount,
        ai_confidence_score,
        ai_validation_reason, ai_validation_result, created_at
    FROM public.event_attendees
    WHERE payment_status IN ('verified', 'rejected')
    AND NOT EXISTS (
        SELECT 1 FROM public.payment_history ph 
        WHERE ph.event_id = event_attendees.event_id 
        AND ph.user_id = event_attendees.user_id 
        AND ph.status = event_attendees.payment_status
        AND (ph.screenshot_url = event_attendees.payment_screenshot_url OR (ph.screenshot_url IS NULL AND event_attendees.payment_screenshot_url IS NULL))
    );
END $$;

-- Enable RLS
ALTER TABLE public.payment_history ENABLE ROW LEVEL SECURITY;

-- NEW RLS Policies for payment_history
CREATE POLICY "Users can view their own payment history" ON public.payment_history
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Event hosts can view history for their events" ON public.payment_history
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.events 
            WHERE events.id = payment_history.event_id 
            AND events.creator_id = auth.uid()
        )
        OR EXISTS (
            SELECT 1 FROM public.event_hosts 
            WHERE event_hosts.event_id = payment_history.event_id 
            AND event_hosts.user_id = auth.uid()
        )
    );

CREATE POLICY "Event hosts can insert history" ON public.payment_history
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.events 
            WHERE events.id = payment_history.event_id 
            AND events.creator_id = auth.uid()
        )
        OR EXISTS (
            SELECT 1 FROM public.event_hosts 
            WHERE event_hosts.event_id = payment_history.event_id 
            AND event_hosts.user_id = auth.uid()
        )
    );

-- Indexing
CREATE INDEX IF NOT EXISTS idx_payment_history_event_id ON public.payment_history(event_id);
CREATE INDEX IF NOT EXISTS idx_payment_history_user_id ON public.payment_history(user_id);
CREATE INDEX IF NOT EXISTS idx_payment_history_status ON public.payment_history(status);
