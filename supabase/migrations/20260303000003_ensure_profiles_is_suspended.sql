-- Ensure profiles.is_suspended and related columns exist (fixes Activity Logs error)
-- Idempotent: safe to run even if 20251018000100 was already applied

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
END $$;
