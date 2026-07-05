-- Create transactions table to track UPI transaction IDs
-- This prevents duplicate payment screenshots from being used across multiple events

CREATE TABLE IF NOT EXISTS public.transactions (
    id UUID NOT NULL DEFAULT gen_random_uuid(),
    transaction_id VARCHAR(20) NOT NULL,
    event_id UUID NOT NULL,
    user_id UUID NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    upi_id VARCHAR(255) NOT NULL,
    payment_method VARCHAR(50) NOT NULL DEFAULT 'upi',
    status VARCHAR(20) NOT NULL DEFAULT 'pending', -- pending, verified, rejected, cancelled
    screenshot_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    verified_at TIMESTAMP WITH TIME ZONE,
    rejected_at TIMESTAMP WITH TIME ZONE,
    cancelled_at TIMESTAMP WITH TIME ZONE,
    verified_by UUID,
    rejected_by UUID,
    admin_notes TEXT,
    
    CONSTRAINT transactions_pkey PRIMARY KEY (id),
    CONSTRAINT transactions_transaction_id_key UNIQUE (transaction_id),
    CONSTRAINT transactions_event_id_fkey FOREIGN KEY (event_id) REFERENCES public.events (id) ON DELETE CASCADE,
    CONSTRAINT transactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users (id) ON DELETE CASCADE,
    CONSTRAINT transactions_verified_by_fkey FOREIGN KEY (verified_by) REFERENCES auth.users (id) ON DELETE SET NULL,
    CONSTRAINT transactions_rejected_by_fkey FOREIGN KEY (rejected_by) REFERENCES auth.users (id) ON DELETE SET NULL,
    CONSTRAINT transactions_status_check CHECK (status IN ('pending', 'verified', 'rejected', 'cancelled')),
    CONSTRAINT transactions_amount_positive CHECK (amount > 0)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_transactions_transaction_id ON public.transactions (transaction_id);
CREATE INDEX IF NOT EXISTS idx_transactions_event_id ON public.transactions (event_id);
CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON public.transactions (user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON public.transactions (status);
CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON public.transactions (created_at);

-- Enable RLS
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Users can view their own transactions
CREATE POLICY "Users can view their own transactions" ON public.transactions
    FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Users can insert their own transactions
CREATE POLICY "Users can insert their own transactions" ON public.transactions
    FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- Users can update their own transactions (for status changes)
CREATE POLICY "Users can update their own transactions" ON public.transactions
    FOR UPDATE TO authenticated USING (auth.uid() = user_id);

-- Event hosts can view transactions for their events
CREATE POLICY "Event hosts can view event transactions" ON public.transactions
    FOR SELECT TO authenticated USING (
        EXISTS (
            SELECT 1 FROM public.events 
            WHERE events.id = transactions.event_id 
            AND events.creator_id = auth.uid()
        )
        OR EXISTS (
            SELECT 1 FROM public.event_hosts 
            WHERE event_hosts.event_id = transactions.event_id 
            AND event_hosts.user_id = auth.uid()
        )
    );

-- Admins can view all transactions
CREATE POLICY "Admins can view all transactions" ON public.transactions
    FOR SELECT TO authenticated USING (
        EXISTS (
            SELECT 1 FROM public.profiles 
            WHERE profiles.user_id = auth.uid() 
            AND profiles.is_admin = true
        )
    );

-- Admins can update all transactions
CREATE POLICY "Admins can update all transactions" ON public.transactions
    FOR UPDATE TO authenticated USING (
        EXISTS (
            SELECT 1 FROM public.profiles 
            WHERE profiles.user_id = auth.uid() 
            AND profiles.is_admin = true
        )
    );

-- Function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_transactions_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to automatically update updated_at
CREATE TRIGGER update_transactions_updated_at
    BEFORE UPDATE ON public.transactions
    FOR EACH ROW
    EXECUTE FUNCTION public.update_transactions_updated_at();

-- Function to check if transaction ID already exists
CREATE OR REPLACE FUNCTION public.check_transaction_exists(p_transaction_id TEXT)
RETURNS TABLE(
    transaction_exists BOOLEAN,
    event_title TEXT,
    event_id UUID,
    user_name TEXT,
    created_at TIMESTAMP WITH TIME ZONE
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        true as transaction_exists,
        e.title as event_title,
        t.event_id,
        p.full_name as user_name,
        t.created_at
    FROM public.transactions t
    JOIN public.events e ON e.id = t.event_id
    JOIN public.profiles p ON p.user_id = t.user_id
    WHERE t.transaction_id = p_transaction_id
    AND t.status IN ('pending', 'verified')
    LIMIT 1;
    
    -- If no results found, return false
    IF NOT FOUND THEN
        RETURN QUERY SELECT false, null::TEXT, null::UUID, null::TEXT, null::TIMESTAMP WITH TIME ZONE;
    END IF;
END;
$$;

-- Function to clean up cancelled/rejected transactions
CREATE OR REPLACE FUNCTION public.cleanup_transaction(p_transaction_id TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    UPDATE public.transactions 
    SET 
        status = 'cancelled',
        cancelled_at = NOW(),
        updated_at = NOW()
    WHERE transaction_id = p_transaction_id
    AND status = 'pending';
    
    RETURN FOUND;
END;
$$;

-- Grant necessary permissions
GRANT SELECT, INSERT, UPDATE ON public.transactions TO authenticated;
GRANT EXECUTE ON FUNCTION public.check_transaction_exists(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_transaction(TEXT) TO authenticated;

-- Add comment
COMMENT ON TABLE public.transactions IS 'Tracks UPI transaction IDs to prevent duplicate payment screenshot usage';
COMMENT ON COLUMN public.transactions.transaction_id IS 'UPI transaction reference number (12-digit numeric)';
COMMENT ON COLUMN public.transactions.status IS 'Transaction status: pending, verified, rejected, cancelled';
