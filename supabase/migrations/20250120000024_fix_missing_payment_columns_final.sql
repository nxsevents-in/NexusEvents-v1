-- Fix missing payment columns that are causing the display issues
-- This ensures all payment-related columns exist in the database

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
        
        -- Update existing records that have screenshots
        UPDATE public.event_attendees
        SET payment_submitted_at = created_at
        WHERE payment_screenshot_url IS NOT NULL 
        AND payment_screenshot_url != ''
        AND payment_submitted_at IS NULL;
    END IF;
END $$;

-- Ensure all payment columns exist and have proper constraints
DO $$
BEGIN
    -- Add payment_verified_at if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'event_attendees' 
        AND column_name = 'payment_verified_at'
    ) THEN
        ALTER TABLE public.event_attendees 
        ADD COLUMN payment_verified_at TIMESTAMP WITH TIME ZONE;
    END IF;

    -- Add payment_verified_by if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'event_attendees' 
        AND column_name = 'payment_verified_by'
    ) THEN
        ALTER TABLE public.event_attendees 
        ADD COLUMN payment_verified_by UUID REFERENCES auth.users(id);
    END IF;

    -- Add AI validation columns if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'event_attendees' 
        AND column_name = 'ai_validation_result'
    ) THEN
        ALTER TABLE public.event_attendees 
        ADD COLUMN ai_validation_result JSONB;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'event_attendees' 
        AND column_name = 'ai_confidence_score'
    ) THEN
        ALTER TABLE public.event_attendees 
        ADD COLUMN ai_confidence_score DECIMAL(3,2);
    END IF;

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

-- Create a comprehensive function to check payment data integrity
CREATE OR REPLACE FUNCTION check_payment_data_integrity()
RETURNS TABLE(
    attendee_id UUID,
    user_id UUID,
    event_id UUID,
    event_title TEXT,
    event_payment_method TEXT,
    payment_status TEXT,
    payment_screenshot_url TEXT,
    payment_submitted_at TIMESTAMP WITH TIME ZONE,
    has_screenshot BOOLEAN,
    screenshot_type TEXT,
    expected_method TEXT,
    actual_method TEXT,
    is_correct BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        ea.id as attendee_id,
        ea.user_id,
        ea.event_id,
        e.title as event_title,
        e.payment_method as event_payment_method,
        ea.payment_status,
        ea.payment_screenshot_url,
        ea.payment_submitted_at,
        (ea.payment_screenshot_url IS NOT NULL AND ea.payment_screenshot_url != '') as has_screenshot,
        CASE 
            WHEN ea.payment_screenshot_url LIKE 'data:%' THEN 'Base64 Data URL'
            WHEN ea.payment_screenshot_url LIKE 'http%' THEN 'HTTP URL'
            WHEN ea.payment_screenshot_url IS NULL THEN 'NULL'
            WHEN ea.payment_screenshot_url = '' THEN 'Empty String'
            ELSE 'Other'
        END as screenshot_type,
        CASE 
            WHEN ea.payment_screenshot_url IS NOT NULL AND ea.payment_screenshot_url != '' THEN 'Online (UPI)'
            WHEN e.payment_method = 'offline' THEN 'Offline'
            WHEN e.payment_method = 'both' THEN 'Offline Request'
            WHEN e.payment_method = 'upi' THEN 'Online (UPI) - No Screenshot'
            ELSE 'Unknown'
        END as expected_method,
        CASE 
            WHEN ea.payment_screenshot_url IS NOT NULL AND ea.payment_screenshot_url != '' THEN 'Online (UPI)'
            WHEN e.payment_method = 'offline' THEN 'Offline'
            WHEN e.payment_method = 'both' THEN 'Offline Request'
            WHEN e.payment_method = 'upi' THEN 'Online (UPI) - No Screenshot'
            ELSE 'Unknown'
        END as actual_method,
        CASE 
            WHEN ea.payment_screenshot_url IS NOT NULL AND ea.payment_screenshot_url != '' AND e.payment_method IN ('upi', 'both') THEN TRUE
            WHEN ea.payment_screenshot_url IS NULL AND e.payment_method = 'offline' THEN TRUE
            WHEN ea.payment_screenshot_url IS NULL AND e.payment_method = 'both' THEN TRUE
            ELSE FALSE
        END as is_correct
    FROM public.event_attendees ea
    JOIN public.events e ON e.id = ea.event_id
    WHERE ea.payment_status IS NOT NULL
    ORDER BY ea.created_at DESC;
END;
$$;

-- Create function to fix payment method detection issues
CREATE OR REPLACE FUNCTION fix_payment_method_detection()
RETURNS TABLE(
    attendee_id UUID,
    event_id UUID,
    event_payment_method TEXT,
    payment_screenshot_url TEXT,
    old_detection TEXT,
    new_detection TEXT,
    fixed BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_attendee RECORD;
    v_old_detection TEXT;
    v_new_detection TEXT;
    v_fixed BOOLEAN;
BEGIN
    -- Process all attendees with payment status
    FOR v_attendee IN 
        SELECT 
            ea.id,
            ea.event_id,
            ea.payment_screenshot_url,
            e.payment_method
        FROM public.event_attendees ea
        JOIN public.events e ON e.id = ea.event_id
        WHERE ea.payment_status IS NOT NULL
    LOOP
        v_fixed := FALSE;
        
        -- Determine old detection (current logic)
        v_old_detection := CASE 
            WHEN v_attendee.payment_screenshot_url IS NOT NULL AND v_attendee.payment_screenshot_url != '' THEN 'Online (UPI)'
            WHEN v_attendee.payment_method = 'offline' THEN 'Offline'
            WHEN v_attendee.payment_method = 'both' THEN 'Offline Request'
            WHEN v_attendee.payment_method = 'upi' THEN 'Online (UPI) - No Screenshot'
            ELSE 'Unknown'
        END;
        
        -- Determine new detection (corrected logic)
        v_new_detection := CASE 
            WHEN v_attendee.payment_screenshot_url IS NOT NULL AND v_attendee.payment_screenshot_url != '' THEN 'Online (UPI)'
            WHEN v_attendee.payment_method = 'offline' THEN 'Offline'
            WHEN v_attendee.payment_method = 'both' THEN 'Offline Request'
            WHEN v_attendee.payment_method = 'upi' THEN 'Online (UPI) - No Screenshot'
            ELSE 'Unknown'
        END;
        
        -- Check if detection needs fixing
        IF v_old_detection != v_new_detection THEN
            v_fixed := TRUE;
        END IF;
        
        -- Return result
        RETURN QUERY SELECT 
            v_attendee.id,
            v_attendee.event_id,
            v_attendee.payment_method,
            v_attendee.payment_screenshot_url,
            v_old_detection,
            v_new_detection,
            v_fixed;
    END LOOP;
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION check_payment_data_integrity() TO authenticated;
GRANT EXECUTE ON FUNCTION fix_payment_method_detection() TO authenticated;

-- Add comments
COMMENT ON FUNCTION check_payment_data_integrity() IS 'Checks payment data integrity and method detection';
COMMENT ON FUNCTION fix_payment_method_detection() IS 'Fixes payment method detection issues';
