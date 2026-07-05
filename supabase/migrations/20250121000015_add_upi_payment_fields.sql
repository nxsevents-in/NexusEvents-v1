-- Add UPI payment fields to events table
ALTER TABLE events 
ADD COLUMN IF NOT EXISTS upi_id TEXT,
ADD COLUMN IF NOT EXISTS payment_verification_required BOOLEAN DEFAULT false;

-- Add payment status fields to event_attendees table
ALTER TABLE event_attendees 
ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'pending' CHECK (payment_status IN ('pending', 'verified', 'rejected')),
ADD COLUMN IF NOT EXISTS payment_screenshot_url TEXT,
ADD COLUMN IF NOT EXISTS payment_verified_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS payment_verified_by UUID REFERENCES auth.users(id);

-- Create index for payment status queries
CREATE INDEX IF NOT EXISTS idx_event_attendees_payment_status ON event_attendees(payment_status);

-- Create index for payment verification queries
CREATE INDEX IF NOT EXISTS idx_event_attendees_payment_verified_at ON event_attendees(payment_verified_at);

-- Add comment to explain payment_status values
COMMENT ON COLUMN event_attendees.payment_status IS 'pending: payment not verified, verified: payment confirmed by host, rejected: payment rejected by host';

-- Create function to update payment status
CREATE OR REPLACE FUNCTION update_payment_status(
  attendee_id UUID,
  new_status TEXT,
  screenshot_url TEXT DEFAULT NULL,
  verified_by UUID DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE event_attendees 
  SET 
    payment_status = new_status,
    payment_screenshot_url = screenshot_url,
    payment_verified_at = CASE WHEN new_status = 'verified' THEN NOW() ELSE payment_verified_at END,
    payment_verified_by = verified_by
  WHERE id = attendee_id;
END;
$$;

-- Grant execute permission on the function
GRANT EXECUTE ON FUNCTION update_payment_status(UUID, TEXT, TEXT, UUID) TO authenticated;

-- Create RLS policies for payment verification
ALTER TABLE event_attendees ENABLE ROW LEVEL SECURITY;

-- Policy to allow hosts to view payment status of attendees
CREATE POLICY "Hosts can view payment status" ON event_attendees
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM events 
      WHERE events.id = event_attendees.event_id 
      AND events.creator_id = auth.uid()
    )
  );

-- Policy to allow hosts to update payment status
CREATE POLICY "Hosts can update payment status" ON event_attendees
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM events 
      WHERE events.id = event_attendees.event_id 
      AND events.creator_id = auth.uid()
    )
  );

-- Policy to allow users to update their own payment status (for uploading screenshots)
CREATE POLICY "Users can update own payment status" ON event_attendees
  FOR UPDATE USING (
    user_id = auth.uid()
  );

-- Policy to allow users to view their own payment status
CREATE POLICY "Users can view own payment status" ON event_attendees
  FOR SELECT USING (
    user_id = auth.uid()
  );
