-- Fix field_name vs field_title column issue
-- This fixes the "null value in column field_name violates not-null constraint" error

-- Check what columns actually exist in event_custom_fields table
DO $$
DECLARE
    v_columns TEXT;
BEGIN
    -- Get all column names for debugging
    SELECT string_agg(column_name, ', ' ORDER BY ordinal_position) INTO v_columns
    FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'event_custom_fields';
    
    -- Log the columns (this will show in the migration output)
    RAISE NOTICE 'Columns in event_custom_fields: %', v_columns;
END $$;

-- Add field_name column if it doesn't exist (in case the code expects it)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'event_custom_fields'
    ) THEN
        -- Add field_name column if missing
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_schema = 'public' 
            AND table_name = 'event_custom_fields' 
            AND column_name = 'field_name'
        ) THEN
            ALTER TABLE public.event_custom_fields 
            ADD COLUMN field_name TEXT;
        END IF;
        
        -- Update field_name to match field_title if field_name is null
        UPDATE public.event_custom_fields
        SET field_name = field_title
        WHERE field_name IS NULL AND field_title IS NOT NULL;
        
        -- Make field_name NOT NULL if it has values
        IF EXISTS (
            SELECT 1 FROM public.event_custom_fields 
            WHERE field_name IS NOT NULL
        ) THEN
            ALTER TABLE public.event_custom_fields 
            ALTER COLUMN field_name SET NOT NULL;
        END IF;
    END IF;
END $$;

-- Create function to get table structure for debugging
CREATE OR REPLACE FUNCTION get_table_structure(p_table_name TEXT)
RETURNS TABLE(
    column_name TEXT,
    data_type TEXT,
    is_nullable TEXT,
    column_default TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        c.column_name::TEXT,
        c.data_type::TEXT,
        c.is_nullable::TEXT,
        c.column_default::TEXT
    FROM information_schema.columns c
    WHERE c.table_schema = 'public' 
    AND c.table_name = p_table_name
    ORDER BY c.ordinal_position;
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION get_table_structure(TEXT) TO authenticated;

-- Add comment
COMMENT ON FUNCTION get_table_structure(TEXT) IS 'Gets the structure of a table for debugging';
