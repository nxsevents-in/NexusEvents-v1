-- Ensure all required columns exist for custom fields and feedback forms
-- This fixes any missing column errors

-- Check and add missing columns to event_custom_fields (only if table exists)
DO $$
BEGIN
    -- Only proceed if the table exists
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'event_custom_fields'
    ) THEN
    -- Add field_options column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'event_custom_fields' 
        AND column_name = 'field_options'
    ) THEN
        ALTER TABLE public.event_custom_fields 
        ADD COLUMN field_options TEXT[] DEFAULT '{}';
    END IF;

    -- Add is_required column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'event_custom_fields' 
        AND column_name = 'is_required'
    ) THEN
        ALTER TABLE public.event_custom_fields 
        ADD COLUMN is_required BOOLEAN DEFAULT FALSE;
    END IF;

    -- Add field_type column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'event_custom_fields' 
        AND column_name = 'field_type'
    ) THEN
        ALTER TABLE public.event_custom_fields 
        ADD COLUMN field_type TEXT NOT NULL DEFAULT 'text';
    END IF;

    -- Add field_title column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'event_custom_fields' 
        AND column_name = 'field_title'
    ) THEN
        ALTER TABLE public.event_custom_fields 
        ADD COLUMN field_title TEXT NOT NULL DEFAULT 'Untitled Field';
    END IF;

    -- Add updated_at column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'event_custom_fields' 
        AND column_name = 'updated_at'
    ) THEN
        ALTER TABLE public.event_custom_fields 
        ADD COLUMN updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
    END IF;
    END IF;
END $$;

-- Check and add missing columns to feedback_forms (only if table exists)
DO $$
BEGIN
    -- Only proceed if the table exists
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'feedback_forms'
    ) THEN
    -- Add created_by column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'feedback_forms' 
        AND column_name = 'created_by'
    ) THEN
        ALTER TABLE public.feedback_forms 
        ADD COLUMN created_by UUID REFERENCES auth.users(id);
    END IF;

    -- Add title column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'feedback_forms' 
        AND column_name = 'title'
    ) THEN
        ALTER TABLE public.feedback_forms 
        ADD COLUMN title TEXT NOT NULL DEFAULT 'Event Feedback';
    END IF;

    -- Add updated_at column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'feedback_forms' 
        AND column_name = 'updated_at'
    ) THEN
        ALTER TABLE public.feedback_forms 
        ADD COLUMN updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
    END IF;
    END IF;
END $$;

-- Check and add missing columns to feedback_questions (only if table exists)
DO $$
BEGIN
    -- Only proceed if the table exists
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'feedback_questions'
    ) THEN
    -- Add display_order column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'feedback_questions' 
        AND column_name = 'display_order'
    ) THEN
        ALTER TABLE public.feedback_questions 
        ADD COLUMN display_order INTEGER NOT NULL DEFAULT 0;
    END IF;

    -- Add required column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'feedback_questions' 
        AND column_name = 'required'
    ) THEN
        ALTER TABLE public.feedback_questions 
        ADD COLUMN required BOOLEAN DEFAULT FALSE;
    END IF;

    -- Add options column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'feedback_questions' 
        AND column_name = 'options'
    ) THEN
        ALTER TABLE public.feedback_questions 
        ADD COLUMN options TEXT[] DEFAULT '{}';
    END IF;

    -- Add question_type column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'feedback_questions' 
        AND column_name = 'question_type'
    ) THEN
        ALTER TABLE public.feedback_questions 
        ADD COLUMN question_type TEXT NOT NULL DEFAULT 'text';
    END IF;

    -- Add question_text column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'feedback_questions' 
        AND column_name = 'question_text'
    ) THEN
        ALTER TABLE public.feedback_questions 
        ADD COLUMN question_text TEXT NOT NULL DEFAULT 'Untitled Question';
    END IF;

    -- Add updated_at column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'feedback_questions' 
        AND column_name = 'updated_at'
    ) THEN
        ALTER TABLE public.feedback_questions 
        ADD COLUMN updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
    END IF;
    END IF;
END $$;

-- Check and add missing columns to feedback_responses (only if table exists)
DO $$
BEGIN
    -- Only proceed if the table exists
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'feedback_responses'
    ) THEN
    -- Add response_value column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'feedback_responses' 
        AND column_name = 'response_value'
    ) THEN
        ALTER TABLE public.feedback_responses 
        ADD COLUMN response_value TEXT;
    END IF;

    -- Add updated_at column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'feedback_responses' 
        AND column_name = 'updated_at'
    ) THEN
        ALTER TABLE public.feedback_responses 
        ADD COLUMN updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
    END IF;
    END IF;
END $$;

-- Check and add missing columns to event_custom_field_responses (only if table exists)
DO $$
BEGIN
    -- Only proceed if the table exists
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'event_custom_field_responses'
    ) THEN
        -- Add response_value column if missing
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_schema = 'public' 
            AND table_name = 'event_custom_field_responses' 
            AND column_name = 'response_value'
        ) THEN
            ALTER TABLE public.event_custom_field_responses 
            ADD COLUMN response_value TEXT;
        END IF;

        -- Add updated_at column if missing
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_schema = 'public' 
            AND table_name = 'event_custom_field_responses' 
            AND column_name = 'updated_at'
        ) THEN
            ALTER TABLE public.event_custom_field_responses 
            ADD COLUMN updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
        END IF;
    END IF;
END $$;

-- Create function to verify all required columns exist
CREATE OR REPLACE FUNCTION verify_required_columns_exist()
RETURNS TABLE(
    table_name TEXT,
    column_name TEXT,
    "exists" BOOLEAN,
    data_type TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Check event_custom_fields columns
    RETURN QUERY
    SELECT 
        'event_custom_fields'::TEXT as table_name,
        'display_order'::TEXT as column_name,
        EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_schema = 'public' 
            AND table_name = 'event_custom_fields' 
            AND column_name = 'display_order'
        ) as "exists",
        (SELECT data_type FROM information_schema.columns 
         WHERE table_schema = 'public' 
         AND table_name = 'event_custom_fields' 
         AND column_name = 'display_order') as data_type
    
    UNION ALL
    
    SELECT 
        'feedback_forms'::TEXT as table_name,
        'created_by'::TEXT as column_name,
        EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_schema = 'public' 
            AND table_name = 'feedback_forms' 
            AND column_name = 'created_by'
        ) as "exists",
        (SELECT data_type FROM information_schema.columns 
         WHERE table_schema = 'public' 
         AND table_name = 'feedback_forms' 
         AND column_name = 'created_by') as data_type;
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION verify_required_columns_exist() TO authenticated;

-- Add comment
COMMENT ON FUNCTION verify_required_columns_exist() IS 'Verifies that all required columns exist in custom fields and feedback tables';
