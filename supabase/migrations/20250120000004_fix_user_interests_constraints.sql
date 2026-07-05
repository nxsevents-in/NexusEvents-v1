-- Fix user_interests table constraints
-- The application is inserting with new columns but the original 'interest' column has NOT NULL constraint

-- Make the original 'interest' column nullable since we're now using 'interest_value'
ALTER TABLE public.user_interests 
ALTER COLUMN interest DROP NOT NULL;

-- Set default value for existing records where interest is null
UPDATE public.user_interests 
SET interest = interest_value 
WHERE interest IS NULL AND interest_value IS NOT NULL;

-- Add a check constraint to ensure at least one of interest or interest_value is provided
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'check_interest_not_null' 
        AND conrelid = 'public.user_interests'::regclass
    ) THEN
        ALTER TABLE public.user_interests 
        ADD CONSTRAINT check_interest_not_null 
        CHECK (interest IS NOT NULL OR interest_value IS NOT NULL);
    END IF;
END $$;

-- Add comment to explain the relationship
COMMENT ON COLUMN public.user_interests.interest IS 'Legacy interest column - use interest_value instead';
COMMENT ON CONSTRAINT check_interest_not_null ON public.user_interests IS 'Ensures either interest or interest_value is provided';
