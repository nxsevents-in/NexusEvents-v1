-- Ensure announcement_bar site setting exists for the global announcement banner.
-- This assumes public.site_settings already exists (see 20250203100000_add_site_settings_featured_section.sql).

INSERT INTO public.site_settings (key, value)
VALUES (
  'announcement_bar',
  jsonb_build_object(
    'version', 1,
    'enabled', false,
    'message', '',
    'linkText', '',
    'linkUrl', '',
    'backgroundColor', '#111827',
    'textColor', '#FFFFFF',
    'showOn', jsonb_build_object(
      'landing', false,
      'auth', false,
      'explore', false
    )
  )::text
)
ON CONFLICT (key) DO NOTHING;

