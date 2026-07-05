-- Migration to add AI assistant credits to user profiles
-- Each user starts with 100 units (100%)
-- Credits refresh every 7 days

ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS ai_credits INTEGER DEFAULT 100,
ADD COLUMN IF NOT EXISTS last_credit_refresh TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- Add a comment to explain the columns
COMMENT ON COLUMN public.profiles.ai_credits IS 'Remaining AI assistant credits in percent (0-100)';
COMMENT ON COLUMN public.profiles.last_credit_refresh IS 'The last time user credits were refreshed (refreshes weekly)';

-- Create an index for potential credit-based queries
CREATE INDEX IF NOT EXISTS idx_profiles_ai_credits ON public.profiles(ai_credits);

-- Prevent users from directly modifying ai_credits or last_credit_refresh
CREATE OR REPLACE FUNCTION public.prevent_direct_ai_credit_updates()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_role text;
BEGIN
  IF NEW.ai_credits IS NOT DISTINCT FROM OLD.ai_credits
     AND NEW.last_credit_refresh IS NOT DISTINCT FROM OLD.last_credit_refresh THEN
    RETURN NEW;
  END IF;

  v_role := auth.role();
  IF COALESCE(v_role, current_user) NOT IN ('service_role', 'postgres') THEN
    RAISE EXCEPTION
      'Direct updates to ai_credits or last_credit_refresh are not allowed for role %',
      COALESCE(v_role, current_user)
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_direct_ai_credit_updates ON public.profiles;
CREATE TRIGGER trg_prevent_direct_ai_credit_updates
BEFORE UPDATE OF ai_credits, last_credit_refresh ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.prevent_direct_ai_credit_updates();
