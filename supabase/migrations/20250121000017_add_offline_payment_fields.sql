-- Add offline payment fields to events table
ALTER TABLE events 
ADD COLUMN IF NOT EXISTS payment_method TEXT DEFAULT 'upi' CHECK (payment_method IN ('upi', 'offline', 'both')),
ADD COLUMN IF NOT EXISTS offline_instructions TEXT;

-- Add index for payment method
CREATE INDEX idx_events_payment_method ON events(payment_method);

-- Update existing events to have 'upi' as default payment method
UPDATE events SET payment_method = 'upi' WHERE payment_method IS NULL;

-- Add comment to explain the payment_method field
COMMENT ON COLUMN events.payment_method IS 'Payment method: upi, offline, or both';
COMMENT ON COLUMN events.offline_instructions IS 'Instructions for offline payments';
