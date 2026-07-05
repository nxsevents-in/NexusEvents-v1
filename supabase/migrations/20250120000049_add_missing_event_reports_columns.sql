-- Add missing columns to existing event_reports table
-- This migration adds the columns that AdminReports.tsx expects

-- Add action_taken column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'event_reports' 
                   AND column_name = 'action_taken') THEN
        ALTER TABLE public.event_reports 
        ADD COLUMN action_taken TEXT DEFAULT 'none' 
        CHECK (action_taken IN ('none', 'warning', 'event_removed', 'user_suspended'));
    END IF;
END $$;

-- Add resolved_by column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'event_reports' 
                   AND column_name = 'resolved_by') THEN
        ALTER TABLE public.event_reports 
        ADD COLUMN resolved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;
    END IF;
END $$;

-- Add resolved_at column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'event_reports' 
                   AND column_name = 'resolved_at') THEN
        ALTER TABLE public.event_reports 
        ADD COLUMN resolved_at TIMESTAMP WITH TIME ZONE;
    END IF;
END $$;

-- Add reviewed_by column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'event_reports' 
                   AND column_name = 'reviewed_by') THEN
        ALTER TABLE public.event_reports 
        ADD COLUMN reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;
    END IF;
END $$;

-- Add reviewed_at column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'event_reports' 
                   AND column_name = 'reviewed_at') THEN
        ALTER TABLE public.event_reports 
        ADD COLUMN reviewed_at TIMESTAMP WITH TIME ZONE;
    END IF;
END $$;

-- Add admin_notes column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'event_reports' 
                   AND column_name = 'admin_notes') THEN
        ALTER TABLE public.event_reports 
        ADD COLUMN admin_notes TEXT;
    END IF;
END $$;

-- Create indexes for new columns if they don't exist
CREATE INDEX IF NOT EXISTS idx_event_reports_action_taken ON public.event_reports(action_taken);
CREATE INDEX IF NOT EXISTS idx_event_reports_resolved_by ON public.event_reports(resolved_by);
CREATE INDEX IF NOT EXISTS idx_event_reports_resolved_at ON public.event_reports(resolved_at);

-- Add comment
COMMENT ON TABLE public.event_reports IS 'Reports submitted by users about events - includes admin resolution tracking';
