-- Add permissions column to event_hosts table
-- This column stores JSONB data for host permissions

-- Add permissions column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'event_hosts' 
                   AND column_name = 'permissions') THEN
        ALTER TABLE public.event_hosts 
        ADD COLUMN permissions JSONB DEFAULT '{"can_edit": false, "can_manage_guests": false, "can_manage_hosts": false}'::jsonb;
    END IF;
END $$;

-- Add added_by column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'event_hosts' 
                   AND column_name = 'added_by') THEN
        ALTER TABLE public.event_hosts 
        ADD COLUMN added_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;
    END IF;
END $$;

-- Add added_at column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'event_hosts' 
                   AND column_name = 'added_at') THEN
        ALTER TABLE public.event_hosts 
        ADD COLUMN added_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
    END IF;
END $$;

-- Update existing hosts to have default permissions
UPDATE public.event_hosts 
SET permissions = '{"can_edit": true, "can_manage_guests": true, "can_manage_hosts": true}'::jsonb
WHERE permissions IS NULL;

-- Add comments
COMMENT ON COLUMN public.event_hosts.permissions IS 'Host permissions stored as JSONB with can_edit, can_manage_guests, and can_manage_hosts flags';
COMMENT ON COLUMN public.event_hosts.added_by IS 'User ID of the person who added this host to the event';
COMMENT ON COLUMN public.event_hosts.added_at IS 'Timestamp when this host was added to the event';
