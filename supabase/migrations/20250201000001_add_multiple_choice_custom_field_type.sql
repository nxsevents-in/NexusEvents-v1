-- Allow 'multiple_choice' as a field_type for event_custom_fields (Additional Information).
-- Multiple choice displays as radio buttons; one option can be selected.

ALTER TABLE public.event_custom_fields
  DROP CONSTRAINT IF EXISTS event_custom_fields_field_type_check;

ALTER TABLE public.event_custom_fields
  ADD CONSTRAINT event_custom_fields_field_type_check
  CHECK (field_type IN ('text', 'email', 'phone', 'number', 'textarea', 'select', 'multiple_choice'));
