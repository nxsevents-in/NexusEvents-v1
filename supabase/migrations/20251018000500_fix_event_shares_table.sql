-- Fix analytics_event_shares table structure

-- First check if the table exists, if not create it
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT FROM pg_tables WHERE tablename = 'analytics_event_shares') THEN
    CREATE TABLE analytics_event_shares (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
      platform TEXT NOT NULL,
      share_url TEXT,
      user_agent TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
    );
    
    -- Add indexes
    CREATE INDEX IF NOT EXISTS idx_analytics_event_shares_event_id ON analytics_event_shares(event_id);
    CREATE INDEX IF NOT EXISTS idx_analytics_event_shares_user_id ON analytics_event_shares(user_id);
  END IF;
END $$;

-- Add visitor_id column if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT FROM information_schema.columns 
    WHERE table_name = 'analytics_event_shares' AND column_name = 'visitor_id'
  ) THEN
    ALTER TABLE analytics_event_shares ADD COLUMN visitor_id TEXT;
  END IF;
END $$;

-- Refresh the schema cache
NOTIFY pgrst, 'reload schema';

-- Ensure RLS policies exist
-- Allow anonymous users to insert shares
DROP POLICY IF EXISTS "Allow anonymous share inserts" ON analytics_event_shares;
CREATE POLICY "Allow anonymous share inserts"
  ON analytics_event_shares
  FOR INSERT
  TO anon
  WITH CHECK (true);

-- Allow authenticated users to insert shares
DROP POLICY IF EXISTS "Allow authenticated users to insert shares" ON analytics_event_shares;
CREATE POLICY "Allow authenticated users to insert shares"
  ON analytics_event_shares
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Allow users to view their own shares
DROP POLICY IF EXISTS "Users can view their own shares" ON analytics_event_shares;
CREATE POLICY "Users can view their own shares"
  ON analytics_event_shares
  FOR SELECT
  USING (auth.uid() = user_id);

-- Allow event creators to view all shares for their events
DROP POLICY IF EXISTS "Event creators can view all shares for their events" ON analytics_event_shares;
CREATE POLICY "Event creators can view all shares for their events"
  ON analytics_event_shares
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM events
      WHERE events.id = analytics_event_shares.event_id
      AND events.creator_id = auth.uid()
    )
  );

-- Enable row level security
ALTER TABLE analytics_event_shares ENABLE ROW LEVEL SECURITY;
