-- Fix RLS policies for payment verification to include authorized hosts

-- Drop existing policies
DROP POLICY IF EXISTS "Hosts can view payment status" ON event_attendees;
DROP POLICY IF EXISTS "Hosts can update payment status" ON event_attendees;

-- Create updated policies that include authorized hosts
CREATE POLICY "Hosts can view payment status" ON event_attendees
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM events 
      WHERE events.id = event_attendees.event_id 
      AND (
        events.creator_id = auth.uid() 
        OR EXISTS (
          SELECT 1 FROM event_hosts 
          WHERE event_hosts.event_id = events.id 
          AND event_hosts.user_id = auth.uid()
        )
      )
    )
  );

-- Policy to allow hosts to update payment status
CREATE POLICY "Hosts can update payment status" ON event_attendees
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM events 
      WHERE events.id = event_attendees.event_id 
      AND (
        events.creator_id = auth.uid() 
        OR EXISTS (
          SELECT 1 FROM event_hosts 
          WHERE event_hosts.event_id = events.id 
          AND event_hosts.user_id = auth.uid()
        )
      )
    )
  );
