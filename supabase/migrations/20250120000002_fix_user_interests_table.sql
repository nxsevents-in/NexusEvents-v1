-- Fix user_interests table by adding missing columns
-- The application expects these columns but they don't exist in the current schema

-- Add missing columns to user_interests table
ALTER TABLE public.user_interests 
ADD COLUMN IF NOT EXISTS interest_value TEXT,
ADD COLUMN IF NOT EXISTS interest_type TEXT DEFAULT 'preference',
ADD COLUMN IF NOT EXISTS display_order INTEGER DEFAULT 0;

-- Update existing records to have default values
UPDATE public.user_interests 
SET 
    interest_value = interest,  -- Copy existing interest to interest_value
    interest_type = 'preference',
    display_order = 0
WHERE interest_value IS NULL;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_user_interests_interest_type ON public.user_interests(interest_type);
CREATE INDEX IF NOT EXISTS idx_user_interests_display_order ON public.user_interests(display_order);
CREATE INDEX IF NOT EXISTS idx_user_interests_interest_value ON public.user_interests(interest_value);

-- Add comments to explain the columns
COMMENT ON COLUMN public.user_interests.interest_value IS 'The actual interest value (e.g., "Technology", "Sports")';
COMMENT ON COLUMN public.user_interests.interest_type IS 'Type of interest (e.g., "preference", "skill", "hobby")';
COMMENT ON COLUMN public.user_interests.display_order IS 'Order for displaying interests in UI';

-- Update RLS policies if needed (the existing policies should still work)
-- No changes needed to existing policies as they use user_id which still exists
