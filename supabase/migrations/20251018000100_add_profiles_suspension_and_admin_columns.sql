-- Add suspension/admin columns to profiles if missing
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'is_suspended'
  ) THEN
    ALTER TABLE public.profiles
      ADD COLUMN is_suspended boolean NOT NULL DEFAULT false,
      ADD COLUMN suspended_reason text NULL,
      ADD COLUMN suspended_at timestamptz NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'is_admin'
  ) THEN
    ALTER TABLE public.profiles
      ADD COLUMN is_admin boolean NOT NULL DEFAULT false;
  END IF;
END $$;

-- Backfill defaults are already handled by DEFAULTs; no further action.

