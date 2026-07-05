ALTER TABLE public.event_certificates ADD COLUMN IF NOT EXISTS font_family TEXT NOT NULL DEFAULT 'Inter, sans-serif';
