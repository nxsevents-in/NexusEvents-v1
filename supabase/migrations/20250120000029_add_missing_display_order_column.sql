-- Add missing display_order column to event_custom_fields table
-- This fixes the "column display_order does not exist" error

-- Add display_order column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'event_custom_fields' 
        AND column_name = 'display_order'
    ) THEN
        ALTER TABLE public.event_custom_fields 
        ADD COLUMN display_order INTEGER NOT NULL DEFAULT 0;
    END IF;
END $$;

-- Update existing records to have proper display_order
UPDATE public.event_custom_fields
SET display_order = 0
WHERE display_order IS NULL;

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_event_custom_fields_display_order 
ON public.event_custom_fields(event_id, display_order);

-- Add comment
COMMENT ON COLUMN public.event_custom_fields.display_order IS 'Order in which custom fields should be displayed in the form';
