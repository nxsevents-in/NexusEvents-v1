-- Add visitor_id column to analytics_event_views table if it doesn't exist
DO $$
BEGIN
    -- Check if the table exists
    IF EXISTS (
        SELECT FROM pg_tables
        WHERE schemaname = 'public' AND tablename = 'analytics_event_views'
    ) THEN
        -- Check if the column doesn't exist yet
        IF NOT EXISTS (
            SELECT FROM information_schema.columns
            WHERE table_schema = 'public'
            AND table_name = 'analytics_event_views'
            AND column_name = 'visitor_id'
        ) THEN
            -- Add the visitor_id column
            ALTER TABLE analytics_event_views ADD COLUMN visitor_id TEXT;
            
            -- Populate visitor_id with user_id or a generated value for existing records
            UPDATE analytics_event_views
            SET visitor_id = COALESCE(
                user_id::text, 
                'legacy_' || id::text
            );
            
            -- Make visitor_id NOT NULL after populating
            ALTER TABLE analytics_event_views ALTER COLUMN visitor_id SET NOT NULL;
            
            -- Create an index on visitor_id
            CREATE INDEX IF NOT EXISTS idx_analytics_event_views_visitor_id ON analytics_event_views(visitor_id);
        END IF;
    END IF;
END $$;

-- Update the get_event_analytics function to handle the visitor_id column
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
    -- Check if visitor_id column exists
    IF EXISTS (
      SELECT FROM information_schema.columns
      WHERE table_schema = 'public'
      AND table_name = 'analytics_event_views'
      AND column_name = 'visitor_id'
    ) THEN
      -- Get views data with visitor_id
      SELECT jsonb_agg(v)
      INTO result
      FROM analytics_event_views v
      WHERE v.event_id = p_event_id;
    ELSE
      -- Get views data without visitor_id (legacy format)
      SELECT jsonb_agg(v)
      INTO result
      FROM analytics_event_views v
      WHERE v.event_id = p_event_id;
    END IF;
    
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

-- Add helper functions for checking and creating tables
CREATE OR REPLACE FUNCTION check_table_exists(table_name TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN EXISTS (
    SELECT FROM pg_tables 
    WHERE schemaname = 'public' AND tablename = table_name
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN FALSE;
END;
$$;

CREATE OR REPLACE FUNCTION check_column_exists(table_name TEXT, column_name TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN EXISTS (
    SELECT FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = table_name
    AND column_name = column_name
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN FALSE;
END;
$$;

CREATE OR REPLACE FUNCTION create_analytics_views_table()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  CREATE TABLE IF NOT EXISTS analytics_event_views (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    visitor_id TEXT NOT NULL,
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
END;
$$;

CREATE OR REPLACE FUNCTION add_visitor_id_column()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Add the visitor_id column if it doesn't exist
  IF NOT EXISTS (
    SELECT FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'analytics_event_views'
    AND column_name = 'visitor_id'
  ) THEN
    ALTER TABLE analytics_event_views ADD COLUMN visitor_id TEXT;
    
    -- Populate visitor_id with user_id or a generated value for existing records
    UPDATE analytics_event_views
    SET visitor_id = COALESCE(
      user_id::text, 
      'legacy_' || id::text
    );
    
    -- Make visitor_id NOT NULL after populating
    ALTER TABLE analytics_event_views ALTER COLUMN visitor_id SET NOT NULL;
    
    -- Create an index on visitor_id
    CREATE INDEX IF NOT EXISTS idx_analytics_event_views_visitor_id ON analytics_event_views(visitor_id);
  END IF;
END;
$$;

-- Function to create a test analytics record
CREATE OR REPLACE FUNCTION create_test_analytics_record()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  test_event_id UUID;
BEGIN
  -- Get a random event ID
  SELECT id INTO test_event_id FROM events LIMIT 1;
  
  -- If we have an event, create a test record
  IF test_event_id IS NOT NULL THEN
    -- Check if the analytics_event_views table exists
    IF EXISTS (
      SELECT FROM pg_tables 
      WHERE schemaname = 'public' AND tablename = 'analytics_event_views'
    ) THEN
      -- Insert a test record
      INSERT INTO analytics_event_views (
        event_id, 
        visitor_id, 
        view_count, 
        referrer, 
        user_agent
      ) VALUES (
        test_event_id, 
        'test_visitor_' || now()::text, 
        1, 
        'test_referrer', 
        'test_user_agent'
      );
    END IF;
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    -- Ignore errors
    NULL;
END;
$$;

-- Fix RLS policies for analytics_event_views
DO $$
BEGIN
  -- First, disable RLS to ensure we can modify the policies
  ALTER TABLE IF EXISTS analytics_event_views DISABLE ROW LEVEL SECURITY;
  
  -- Drop existing policies if they exist
  DROP POLICY IF EXISTS "Allow insert for authenticated users" ON analytics_event_views;
  DROP POLICY IF EXISTS "Allow select for authenticated users" ON analytics_event_views;
  DROP POLICY IF EXISTS "Allow select for event creators" ON analytics_event_views;
  DROP POLICY IF EXISTS "Allow select for admins" ON analytics_event_views;
  
  -- Re-enable RLS
  ALTER TABLE IF EXISTS analytics_event_views ENABLE ROW LEVEL SECURITY;
  
  -- Create new policies
  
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
END $$;

-- Function to disable RLS for analytics tables (for development use only)
CREATE OR REPLACE FUNCTION disable_analytics_rls()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Disable RLS for analytics tables
  ALTER TABLE IF EXISTS analytics_event_views DISABLE ROW LEVEL SECURITY;
  ALTER TABLE IF EXISTS analytics_event_shares DISABLE ROW LEVEL SECURITY;
  ALTER TABLE IF EXISTS analytics_ticket_interactions DISABLE ROW LEVEL SECURITY;
  ALTER TABLE IF EXISTS event_check_ins DISABLE ROW LEVEL SECURITY;
END;
$$;
