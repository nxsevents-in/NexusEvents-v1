-- Cleanup debugging functions
-- Remove all the test and debug functions that were created for troubleshooting

-- Drop debugging functions
DROP FUNCTION IF EXISTS test_custom_field_responses_insert(UUID, UUID, UUID, TEXT);
DROP FUNCTION IF EXISTS debug_custom_fields_state();
DROP FUNCTION IF EXISTS test_custom_field_flow(UUID, UUID, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS test_custom_fields_basic();
DROP FUNCTION IF EXISTS test_custom_field_responses_complete_flow();

-- Add comment
COMMENT ON TABLE public.event_custom_fields IS 'Custom fields for events';
COMMENT ON TABLE public.event_custom_field_responses IS 'User responses to custom fields';
