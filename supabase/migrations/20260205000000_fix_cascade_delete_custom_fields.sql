-- Fix CASCADE DELETE bug that wipes custom field responses when editing events
-- This migration changes the foreign key constraint to prevent data loss

-- Step 1: Drop the existing foreign key constraint
ALTER TABLE public.event_custom_field_responses 
DROP CONSTRAINT IF EXISTS event_custom_field_responses_field_id_fkey;

-- Step 2: Add new constraint with SET NULL instead of CASCADE
-- This prevents automatic deletion of responses when fields are deleted
ALTER TABLE public.event_custom_field_responses
ADD CONSTRAINT event_custom_field_responses_field_id_fkey
FOREIGN KEY (field_id) 
REFERENCES public.event_custom_fields(id) 
ON DELETE SET NULL;

-- Step 3: Make field_id nullable to support SET NULL
ALTER TABLE public.event_custom_field_responses
ALTER COLUMN field_id DROP NOT NULL;

-- Add comment explaining the change
COMMENT ON CONSTRAINT event_custom_field_responses_field_id_fkey 
ON public.event_custom_field_responses IS 
'Changed from CASCADE to SET NULL to prevent data loss when custom fields are updated during event editing';
