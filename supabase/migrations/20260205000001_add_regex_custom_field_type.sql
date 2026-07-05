-- Add regex custom field type support
-- Allows event creators to define custom validation patterns

-- Step 1: Drop the existing CHECK constraint FIRST (before adding columns)
ALTER TABLE public.event_custom_fields
DROP CONSTRAINT IF EXISTS event_custom_fields_field_type_check;

-- Step 2: Add new columns for regex pattern and error message
ALTER TABLE public.event_custom_fields
ADD COLUMN IF NOT EXISTS regex_pattern TEXT,
ADD COLUMN IF NOT EXISTS regex_error_message TEXT;

-- Step 3: Add updated CHECK constraint with 'regex' type
ALTER TABLE public.event_custom_fields
ADD CONSTRAINT event_custom_fields_field_type_check
CHECK (field_type IN ('text', 'email', 'phone', 'number', 'textarea', 'select', 'multiple_choice', 'regex'));

-- Add comments
COMMENT ON COLUMN public.event_custom_fields.regex_pattern IS 
'Regular expression pattern for validating regex field type inputs';

COMMENT ON COLUMN public.event_custom_fields.regex_error_message IS 
'Custom error message to show when regex validation fails';
