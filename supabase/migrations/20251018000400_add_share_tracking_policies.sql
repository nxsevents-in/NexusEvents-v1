-- Add visitor_id column to analytics_event_shares table and add policies for share tracking

-- Add visitor_id column to analytics_event_shares if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT FROM information_schema.columns 
    WHERE table_name = 'analytics_event_shares' AND column_name = 'visitor_id'
  ) THEN
    ALTER TABLE analytics_event_shares ADD COLUMN visitor_id TEXT;
  END IF;
END $$;

-- Function to add visitor_id column to shares table
CREATE OR REPLACE FUNCTION add_visitor_id_column_to_shares()
RETURNS boolean AS $$
BEGIN
  IF NOT EXISTS (
    SELECT FROM information_schema.columns 
    WHERE table_name = 'analytics_event_shares' AND column_name = 'visitor_id'
  ) THEN
    ALTER TABLE analytics_event_shares ADD COLUMN visitor_id TEXT;
    RETURN true;
  END IF;
  RETURN false;
END;
$$ LANGUAGE plpgsql;

-- Allow anonymous users to insert shares
CREATE POLICY IF NOT EXISTS "Allow anonymous share inserts"
  ON analytics_event_shares
  FOR INSERT
  TO anon
  WITH CHECK (true);

-- Allow authenticated users to insert shares
CREATE POLICY IF NOT EXISTS "Allow authenticated users to insert shares"
  ON analytics_event_shares
  FOR INSERT
  TO authenticated
  WITH CHECK (true);
