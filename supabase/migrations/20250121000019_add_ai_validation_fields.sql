-- Add AI validation fields to event_attendees table
ALTER TABLE event_attendees 
ADD COLUMN IF NOT EXISTS ai_validation_result JSONB,
ADD COLUMN IF NOT EXISTS ai_confidence_score INTEGER,
ADD COLUMN IF NOT EXISTS ai_validation_reason TEXT;

-- Add comment to explain the fields
COMMENT ON COLUMN event_attendees.ai_validation_result IS 'JSON object containing AI validation details including isValid, confidence, reason, detectedAmount, detectedUPI';
COMMENT ON COLUMN event_attendees.ai_confidence_score IS 'Confidence score from AI validation (0-100)';
COMMENT ON COLUMN event_attendees.ai_validation_reason IS 'Human-readable reason for AI validation result';

