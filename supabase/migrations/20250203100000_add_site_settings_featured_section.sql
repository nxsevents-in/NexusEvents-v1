-- Site settings for admin-configurable UI (e.g. featured section name and icon).
-- Keys: featured_section_title, featured_section_icon (Lucide icon name).

CREATE TABLE IF NOT EXISTS public.site_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Defaults for featured section on Explore
INSERT INTO public.site_settings (key, value)
VALUES
  ('featured_section_title', 'Featured Events'),
  ('featured_section_icon', 'Star'),
  ('featured_section_subtitle', 'Hand-picked events for you')
ON CONFLICT (key) DO NOTHING;

-- Anyone can read (so Explore page can show custom title/icon without auth)
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read site_settings"
  ON public.site_settings FOR SELECT
  USING (true);

-- Only admins can update
CREATE POLICY "Admins can update site_settings"
  ON public.site_settings FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.is_admin = true
    )
  );

-- Only admins can insert (for future keys)
CREATE POLICY "Admins can insert site_settings"
  ON public.site_settings FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.is_admin = true
    )
  );

COMMENT ON TABLE public.site_settings IS 'Admin-editable site config (e.g. featured section title/icon on Explore).';
