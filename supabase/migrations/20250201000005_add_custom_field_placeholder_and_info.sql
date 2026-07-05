-- Add placeholder and field_info (description) to custom registration fields.
-- placeholder: shown inside the input when empty.
-- field_info: shown when user clicks the info (i) button next to the field.

ALTER TABLE public.event_custom_fields
  ADD COLUMN IF NOT EXISTS placeholder TEXT,
  ADD COLUMN IF NOT EXISTS field_info TEXT;

COMMENT ON COLUMN public.event_custom_fields.placeholder IS 'Placeholder text for the input when empty';
COMMENT ON COLUMN public.event_custom_fields.field_info IS 'Help text shown when user clicks the info button for this field';
