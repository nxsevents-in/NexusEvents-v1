-- Add missing payment-related columns to event_attendees table
-- This fixes the error about missing payment_submitted_at column

-- Add payment_submitted_at column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'event_attendees' 
        AND column_name = 'payment_submitted_at'
    ) THEN
        ALTER TABLE public.event_attendees 
        ADD COLUMN payment_submitted_at TIMESTAMP WITH TIME ZONE;
    END IF;
END $$;

-- Add payment_verified_at column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'event_attendees' 
        AND column_name = 'payment_verified_at'
    ) THEN
        ALTER TABLE public.event_attendees 
        ADD COLUMN payment_verified_at TIMESTAMP WITH TIME ZONE;
    END IF;
END $$;

-- Add payment_verified_by column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'event_attendees' 
        AND column_name = 'payment_verified_by'
    ) THEN
        ALTER TABLE public.event_attendees 
        ADD COLUMN payment_verified_by UUID REFERENCES auth.users(id);
    END IF;
END $$;

-- Add payment_screenshot_url column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'event_attendees' 
        AND column_name = 'payment_screenshot_url'
    ) THEN
        ALTER TABLE public.event_attendees 
        ADD COLUMN payment_screenshot_url TEXT;
    END IF;
END $$;

-- Add payment_status column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'event_attendees' 
        AND column_name = 'payment_status'
    ) THEN
        ALTER TABLE public.event_attendees 
        ADD COLUMN payment_status TEXT CHECK (payment_status IN ('pending', 'verified', 'rejected'));
    END IF;
END $$;

-- Add AI validation columns if they don't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'event_attendees' 
        AND column_name = 'ai_validation_result'
    ) THEN
        ALTER TABLE public.event_attendees 
        ADD COLUMN ai_validation_result JSONB;
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'event_attendees' 
        AND column_name = 'ai_confidence_score'
    ) THEN
        ALTER TABLE public.event_attendees 
        ADD COLUMN ai_confidence_score DECIMAL(3,2);
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'event_attendees' 
        AND column_name = 'ai_validation_reason'
    ) THEN
        ALTER TABLE public.event_attendees 
        ADD COLUMN ai_validation_reason TEXT;
    END IF;
END $$;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_event_attendees_payment_status 
ON public.event_attendees(payment_status) 
WHERE payment_status IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_event_attendees_payment_submitted_at 
ON public.event_attendees(payment_submitted_at) 
WHERE payment_submitted_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_event_attendees_payment_verified_at 
ON public.event_attendees(payment_verified_at) 
WHERE payment_verified_at IS NOT NULL;

-- Add comments
COMMENT ON COLUMN public.event_attendees.payment_submitted_at IS 'Timestamp when payment screenshot was submitted';
COMMENT ON COLUMN public.event_attendees.payment_verified_at IS 'Timestamp when payment was verified by host';
COMMENT ON COLUMN public.event_attendees.payment_verified_by IS 'User ID of the host who verified the payment';
COMMENT ON COLUMN public.event_attendees.payment_screenshot_url IS 'URL of the payment screenshot';
COMMENT ON COLUMN public.event_attendees.payment_status IS 'Payment verification status: pending, verified, or rejected';
COMMENT ON COLUMN public.event_attendees.ai_validation_result IS 'AI validation result for payment screenshot';
COMMENT ON COLUMN public.event_attendees.ai_confidence_score IS 'AI confidence score for payment validation';
COMMENT ON COLUMN public.event_attendees.ai_validation_reason IS 'AI validation reason for payment decision';
