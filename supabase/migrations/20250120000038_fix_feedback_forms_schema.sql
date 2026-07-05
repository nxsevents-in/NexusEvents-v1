-- Fix feedback_forms table schema to remove the questions column
-- The questions are stored in a separate feedback_questions table

-- Check if the questions column exists and remove it
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'feedback_forms' 
        AND column_name = 'questions'
    ) THEN
        ALTER TABLE public.feedback_forms DROP COLUMN questions;
    END IF;
END $$;

-- Check if the description column exists and remove it if not needed
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'feedback_forms' 
        AND column_name = 'description'
    ) THEN
        ALTER TABLE public.feedback_forms DROP COLUMN description;
    END IF;
END $$;

-- Check if the is_active column exists and remove it if not needed
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'feedback_forms' 
        AND column_name = 'is_active'
    ) THEN
        ALTER TABLE public.feedback_forms DROP COLUMN is_active;
    END IF;
END $$;

-- Ensure the table has the correct structure
-- Add created_by column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'feedback_forms' 
        AND column_name = 'created_by'
    ) THEN
        ALTER TABLE public.feedback_forms 
        ADD COLUMN created_by UUID REFERENCES auth.users(id) ON DELETE CASCADE;
    END IF;
END $$;

-- Add updated_at column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'feedback_forms' 
        AND column_name = 'updated_at'
    ) THEN
        ALTER TABLE public.feedback_forms 
        ADD COLUMN updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
    END IF;
END $$;

-- Create trigger for updated_at if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger 
        WHERE tgname = 'update_feedback_forms_updated_at'
    ) THEN
        CREATE TRIGGER update_feedback_forms_updated_at
            BEFORE UPDATE ON public.feedback_forms
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;

-- Add comment
COMMENT ON TABLE public.feedback_forms IS 'Feedback forms for events - questions are stored in feedback_questions table';
