-- Add INSERT and UPDATE policies for event_check_ins table

-- Allow event creators to insert check-ins for their events
CREATE POLICY IF NOT EXISTS "Event creators can insert check-ins for their events"
  ON event_check_ins
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM events
      WHERE events.id = event_check_ins.event_id
      AND events.creator_id = auth.uid()
    )
  );

-- Allow event creators to update check-ins for their events (for check-out functionality)
CREATE POLICY IF NOT EXISTS "Event creators can update check-ins for their events"
  ON event_check_ins
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM events
      WHERE events.id = event_check_ins.event_id
      AND events.creator_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM events
      WHERE events.id = event_check_ins.event_id
      AND events.creator_id = auth.uid()
    )
  );

-- Allow event hosts to insert check-ins
CREATE POLICY IF NOT EXISTS "Event hosts can insert check-ins"
  ON event_check_ins
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM event_hosts
      WHERE event_hosts.event_id = event_check_ins.event_id
      AND event_hosts.user_id = auth.uid()
    )
  );

-- Allow event hosts to update check-ins
CREATE POLICY IF NOT EXISTS "Event hosts can update check-ins"
  ON event_check_ins
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM event_hosts
      WHERE event_hosts.event_id = event_check_ins.event_id
      AND event_hosts.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM event_hosts
      WHERE event_hosts.event_id = event_check_ins.event_id
      AND event_hosts.user_id = auth.uid()
    )
  );
