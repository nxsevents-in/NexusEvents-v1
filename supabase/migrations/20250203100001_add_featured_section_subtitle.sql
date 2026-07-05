-- Add featured section subtitle to site_settings (for existing DBs that ran 20250203100000 before subtitle was added).
INSERT INTO public.site_settings (key, value)
VALUES ('featured_section_subtitle', 'Hand-picked events for you')
ON CONFLICT (key) DO NOTHING;
