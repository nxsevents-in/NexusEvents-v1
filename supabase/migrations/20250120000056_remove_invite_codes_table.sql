-- Remove invite codes table and related functionality
-- This migration removes all invite code related database objects

-- Drop RLS policies for invite_codes table
DROP POLICY IF EXISTS "Admins can view invite codes" ON public.invite_codes;
DROP POLICY IF EXISTS "Admins can insert invite codes" ON public.invite_codes;
DROP POLICY IF EXISTS "Admins can update invite codes" ON public.invite_codes;
DROP POLICY IF EXISTS "Admins can delete invite codes" ON public.invite_codes;

-- Drop functions related to invite codes
DROP FUNCTION IF EXISTS public.generate_invite_code();
DROP FUNCTION IF EXISTS public.use_invite_code(TEXT, UUID);
DROP FUNCTION IF EXISTS public.validate_invite_code(TEXT);
DROP FUNCTION IF EXISTS public.emergency_use_invite_code(TEXT, UUID);
DROP FUNCTION IF EXISTS public.simple_use_invite_code(TEXT, UUID);

-- Drop the invite_codes table
DROP TABLE IF EXISTS public.invite_codes;

-- Add comment
COMMENT ON SCHEMA public IS 'Invite codes functionality has been removed as signup no longer requires invite codes';
