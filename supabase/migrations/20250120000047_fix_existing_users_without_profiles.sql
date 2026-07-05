-- Fix existing users who don't have profiles
-- This migration creates profiles for users who exist in auth.users but not in profiles

-- Create profiles for existing users who don't have them
INSERT INTO public.profiles (
  id,
  user_id,
  email,
  full_name,
  created_at,
  updated_at
)
SELECT 
  au.id,
  au.id,
  au.email,
  COALESCE(
    (au.raw_user_meta_data::jsonb)->>'full_name',
    CASE 
      WHEN (au.raw_user_meta_data::jsonb)->>'first_name' IS NOT NULL AND (au.raw_user_meta_data::jsonb)->>'last_name' IS NOT NULL 
      THEN CONCAT((au.raw_user_meta_data::jsonb)->>'first_name', ' ', (au.raw_user_meta_data::jsonb)->>'last_name')
      WHEN (au.raw_user_meta_data::jsonb)->>'first_name' IS NOT NULL 
      THEN (au.raw_user_meta_data::jsonb)->>'first_name'
      ELSE au.email
    END
  ) as full_name,
  au.created_at,
  NOW()
FROM auth.users au
LEFT JOIN public.profiles p ON p.id = au.id
WHERE p.id IS NULL
AND au.email IS NOT NULL;

-- Add comment
COMMENT ON TABLE public.profiles IS 'User profiles - automatically created when users sign up';
