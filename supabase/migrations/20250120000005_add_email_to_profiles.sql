-- Add email column to profiles table
-- The AdminDashboard is trying to query profiles.email but this column doesn't exist

-- Add email column to profiles table
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS email TEXT;

-- Create index for email queries
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);

-- Add comment
COMMENT ON COLUMN public.profiles.email IS 'User email address - can be used for display purposes';

-- Note: This email column is separate from auth.users.email
-- It's typically used for display purposes in the application
