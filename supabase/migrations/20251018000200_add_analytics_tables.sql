-- Create analytics tables for event tracking

-- Table for tracking event views
CREATE TABLE IF NOT EXISTS analytics_event_views (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  visitor_id TEXT NOT NULL, -- Fingerprint or IP for anonymous users
  view_count INTEGER NOT NULL DEFAULT 1,
  first_viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  referrer TEXT,
  user_agent TEXT,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add index for faster queries
CREATE INDEX IF NOT EXISTS idx_analytics_event_views_event_id ON analytics_event_views(event_id);
CREATE INDEX IF NOT EXISTS idx_analytics_event_views_user_id ON analytics_event_views(user_id);
CREATE INDEX IF NOT EXISTS idx_analytics_event_views_visitor_id ON analytics_event_views(visitor_id);

-- Table for tracking event shares
CREATE TABLE IF NOT EXISTS analytics_event_shares (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  platform TEXT NOT NULL, -- 'facebook', 'twitter', 'whatsapp', 'email', etc.
  shared_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  share_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add index for faster queries
CREATE INDEX IF NOT EXISTS idx_analytics_event_shares_event_id ON analytics_event_shares(event_id);
CREATE INDEX IF NOT EXISTS idx_analytics_event_shares_user_id ON analytics_event_shares(user_id);

-- Table for tracking ticket interactions
CREATE TABLE IF NOT EXISTS analytics_ticket_interactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  ticket_id UUID REFERENCES tickets(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  interaction_type TEXT NOT NULL, -- 'view', 'download', 'share', etc.
  interaction_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add index for faster queries
CREATE INDEX IF NOT EXISTS idx_analytics_ticket_interactions_event_id ON analytics_ticket_interactions(event_id);
CREATE INDEX IF NOT EXISTS idx_analytics_ticket_interactions_ticket_id ON analytics_ticket_interactions(ticket_id);
CREATE INDEX IF NOT EXISTS idx_analytics_ticket_interactions_user_id ON analytics_ticket_interactions(user_id);

-- Table for tracking event check-ins
CREATE TABLE IF NOT EXISTS event_check_ins (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  attendee_id UUID NOT NULL REFERENCES event_attendees(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  checked_in_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  checked_in_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  check_in_method TEXT, -- 'qr', 'manual', etc.
  is_early_check_in BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add index for faster queries
CREATE INDEX IF NOT EXISTS idx_event_check_ins_event_id ON event_check_ins(event_id);
CREATE INDEX IF NOT EXISTS idx_event_check_ins_attendee_id ON event_check_ins(attendee_id);
CREATE INDEX IF NOT EXISTS idx_event_check_ins_user_id ON event_check_ins(user_id);

-- Add RPC functions to safely get analytics data
CREATE OR REPLACE FUNCTION get_event_analytics(p_event_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  result JSONB;
BEGIN
  -- Check if the table exists
  IF EXISTS (
    SELECT FROM pg_tables 
    WHERE schemaname = 'public' AND tablename = 'analytics_event_views'
  ) THEN
    -- Get views data
    SELECT jsonb_agg(v)
    INTO result
    FROM analytics_event_views v
    WHERE v.event_id = p_event_id;
    
    RETURN COALESCE(result, '[]'::JSONB);
  ELSE
    -- Return empty array if table doesn't exist
    RETURN '[]'::JSONB;
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    -- Return empty array on any error
    RETURN '[]'::JSONB;
END;
$$;

CREATE OR REPLACE FUNCTION get_event_shares(event_id UUID)
RETURNS SETOF analytics_event_shares
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY SELECT * FROM analytics_event_shares WHERE analytics_event_shares.event_id = $1;
EXCEPTION
  WHEN undefined_table THEN
    RETURN;
END;
$$;

CREATE OR REPLACE FUNCTION get_ticket_interactions(event_id UUID)
RETURNS SETOF analytics_ticket_interactions
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY SELECT * FROM analytics_ticket_interactions WHERE analytics_ticket_interactions.event_id = $1;
EXCEPTION
  WHEN undefined_table THEN
    RETURN;
END;
$$;

CREATE OR REPLACE FUNCTION get_event_check_ins(event_id UUID)
RETURNS SETOF event_check_ins
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY SELECT * FROM event_check_ins WHERE event_check_ins.event_id = $1;
EXCEPTION
  WHEN undefined_table THEN
    RETURN;
END;
$$;

-- Add RLS policies
ALTER TABLE analytics_event_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_event_shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_ticket_interactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_check_ins ENABLE ROW LEVEL SECURITY;

-- Allow all authenticated users to insert their own analytics data
CREATE POLICY "Allow insert for authenticated users"
  ON analytics_event_views
  FOR INSERT
  TO authenticated
  WITH CHECK (true);  -- Allow all inserts for authenticated users

-- Allow users to view their own analytics data
CREATE POLICY "Allow select for authenticated users"
  ON analytics_event_views
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Allow event creators to view all analytics for their events
CREATE POLICY "Allow select for event creators"
  ON analytics_event_views
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM events
      WHERE events.id = analytics_event_views.event_id
      AND events.creator_id = auth.uid()
    )
  );

-- Allow admins to view all analytics
CREATE POLICY "Allow select for admins"
  ON analytics_event_views
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.user_id = auth.uid()
      AND profiles.is_admin = true
    )
  );
  
-- Allow anonymous access for tracking views
CREATE POLICY "Allow anonymous inserts"
  ON analytics_event_views
  FOR INSERT
  TO anon
  WITH CHECK (true);

-- Allow users to view their own shares
CREATE POLICY "Users can view their own shares"
  ON analytics_event_shares
  FOR SELECT
  USING (auth.uid() = user_id);

-- Allow event creators to view all shares for their events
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

-- Allow users to view their own ticket interactions
CREATE POLICY "Users can view their own ticket interactions"
  ON analytics_ticket_interactions
  FOR SELECT
  USING (auth.uid() = user_id);

-- Allow event creators to view all ticket interactions for their events
CREATE POLICY "Event creators can view all ticket interactions for their events"
  ON analytics_ticket_interactions
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM events
      WHERE events.id = analytics_ticket_interactions.event_id
      AND events.creator_id = auth.uid()
    )
  );

-- Allow users to view check-ins for events they're attending
CREATE POLICY "Users can view check-ins for events they're attending"
  ON event_check_ins
  FOR SELECT
  USING (auth.uid() = user_id);

-- Allow event creators to view all check-ins for their events
CREATE POLICY "Event creators can view all check-ins for their events"
  ON event_check_ins
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM events
      WHERE events.id = event_check_ins.event_id
      AND events.creator_id = auth.uid()
    )
  );
