-- Fix profiles table structure issues
-- The application code is trying to query profiles using user_id but the table uses id

-- Check if we need to add a user_id column or if the queries need to be fixed
-- Based on the error logs, it seems the application expects user_id column

-- Add user_id column to profiles table (if it doesn't exist)
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- Update existing records to populate user_id from id
UPDATE public.profiles 
SET user_id = id 
WHERE user_id IS NULL;

-- Create unique index on user_id
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_user_id ON public.profiles(user_id);

-- Add comment
COMMENT ON COLUMN public.profiles.user_id IS 'Reference to auth.users.id - duplicate of id column for compatibility';

-- Note: The application code is using user_id in queries, so we need this column
-- even though it's redundant with the id column
