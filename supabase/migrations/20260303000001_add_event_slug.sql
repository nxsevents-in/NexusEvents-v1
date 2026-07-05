-- Add custom URL slug to events for shareable links like /event/codedebuuging
-- Slug is optional; when set, /event/:slug works. When null, /event/:id still works.

-- Add slug column: unique, nullable, lowercase alphanumeric + hyphens
ALTER TABLE public.events
ADD COLUMN IF NOT EXISTS slug TEXT;

-- Ensure slug format: lowercase, 3-60 chars, only [a-z0-9-], no leading/trailing hyphens
-- Make this migration idempotent by dropping any existing constraint first
ALTER TABLE public.events
DROP CONSTRAINT IF EXISTS events_slug_format;

ALTER TABLE public.events
ADD CONSTRAINT events_slug_format CHECK (
  slug IS NULL OR (
    length(slug) >= 3 AND length(slug) <= 60
    AND slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    AND slug !~ '--'
  )
);

-- Unique index for slug lookups (partial - only where slug is not null)
CREATE UNIQUE INDEX IF NOT EXISTS idx_events_slug ON public.events (slug) WHERE slug IS NOT NULL;

COMMENT ON COLUMN public.events.slug IS 'Custom URL slug for shareable links (e.g. codedebuuging). Optional; when null, event ID is used in URLs.';
