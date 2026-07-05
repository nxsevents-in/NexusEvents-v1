-- Add is_hybrid column to events table
-- The application code is trying to use is_hybrid but this column doesn't exist in the database

-- Add is_hybrid column to events table
ALTER TABLE public.events 
ADD COLUMN IF NOT EXISTS is_hybrid BOOLEAN DEFAULT FALSE;

-- Create index for is_hybrid queries
CREATE INDEX IF NOT EXISTS idx_events_is_hybrid ON public.events(is_hybrid);

-- Add comment
COMMENT ON COLUMN public.events.is_hybrid IS 'Whether the event is hybrid (both in-person and virtual)';

-- Update existing events to set is_hybrid based on existing data
-- If an event has both location and online_link, it might be hybrid
UPDATE public.events 
SET is_hybrid = TRUE 
WHERE location IS NOT NULL 
  AND online_link IS NOT NULL 
  AND online_link != ''
  AND is_hybrid IS NULL;
