-- Add INSERT policies for payment_rejections
-- This allows event creators and hosts to log rejections

CREATE POLICY "Event creators can insert rejections" ON public.payment_rejections
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.events 
            WHERE events.id = payment_rejections.event_id 
            AND events.creator_id = auth.uid()
        )
    );

CREATE POLICY "Event hosts can insert rejections" ON public.payment_rejections
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.event_hosts 
            WHERE event_hosts.event_id = payment_rejections.event_id 
            AND event_hosts.user_id = auth.uid()
        )
    );

-- Also add a policy for system-level inserts (security definer functions often bypass this, but for direct client inserts)
-- Since the current verifyPayment call is from the client side, we need these policies.
