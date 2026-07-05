-- Add multi-day check-in support
-- Adds check_in_day column so attendees can be checked in once per day

-- Add check_in_day column (defaults to 1 for backward compatibility)
ALTER TABLE event_check_ins ADD COLUMN IF NOT EXISTS check_in_day INTEGER NOT NULL DEFAULT 1;

-- Add unique constraint: one check-in per attendee per day per event
-- This replaces the implicit single-check-in behavior with explicit per-day tracking
CREATE UNIQUE INDEX IF NOT EXISTS idx_event_check_ins_unique_day
  ON event_check_ins(event_id, attendee_id, check_in_day);

-- Add index for faster per-day queries
CREATE INDEX IF NOT EXISTS idx_event_check_ins_day ON event_check_ins(check_in_day);
