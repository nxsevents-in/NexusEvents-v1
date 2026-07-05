-- Add all missing columns based on the TypeScript types definition
-- This migration ensures the database schema matches the types.ts file

-- ==============================================
-- EVENTS TABLE - Add missing columns
-- ==============================================
ALTER TABLE public.events 
ADD COLUMN IF NOT EXISTS is_hybrid BOOLEAN DEFAULT FALSE;

-- ==============================================
-- PROFILES TABLE - Add missing columns
-- ==============================================
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS email TEXT,
ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
ADD COLUMN IF NOT EXISTS instagram TEXT,
ADD COLUMN IF NOT EXISTS linkedin TEXT,
ADD COLUMN IF NOT EXISTS twitter TEXT,
ADD COLUMN IF NOT EXISTS username TEXT,
ADD COLUMN IF NOT EXISTS website TEXT,
ADD COLUMN IF NOT EXISTS youtube TEXT,
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- Update existing records to populate user_id from id
UPDATE public.profiles 
SET user_id = id 
WHERE user_id IS NULL;

-- ==============================================
-- USER_INTERESTS TABLE - Add missing columns
-- ==============================================
ALTER TABLE public.user_interests 
ADD COLUMN IF NOT EXISTS interest_value TEXT,
ADD COLUMN IF NOT EXISTS interest_type TEXT DEFAULT 'preference',
ADD COLUMN IF NOT EXISTS display_order INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- Make the original 'interest' column nullable since we're now using 'interest_value'
ALTER TABLE public.user_interests 
ALTER COLUMN interest DROP NOT NULL;

-- Update existing records to populate new columns from existing data
UPDATE public.user_interests 
SET 
    interest_value = COALESCE(interest_value, interest),
    interest_type = COALESCE(interest_type, 'preference'),
    display_order = COALESCE(display_order, 0)
WHERE interest_value IS NULL OR interest_type IS NULL OR display_order IS NULL;

-- ==============================================
-- NOTIFICATIONS TABLE - Add missing columns
-- ==============================================
ALTER TABLE public.notifications 
ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES public.events(id) ON DELETE CASCADE,
ADD COLUMN IF NOT EXISTS related_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- ==============================================
-- TICKETS TABLE - Add missing columns (if table exists)
-- ==============================================
-- Check if tickets table exists and add missing columns
DO $$
BEGIN
    IF EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'tickets') THEN
        ALTER TABLE public.tickets 
        ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
    END IF;
END $$;

-- ==============================================
-- CREATE INDEXES FOR BETTER PERFORMANCE
-- ==============================================

-- Events indexes
CREATE INDEX IF NOT EXISTS idx_events_is_hybrid ON public.events(is_hybrid);

-- Profiles indexes
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);
CREATE INDEX IF NOT EXISTS idx_profiles_user_id ON public.profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_profiles_username ON public.profiles(username);

-- User interests indexes
CREATE INDEX IF NOT EXISTS idx_user_interests_interest_type ON public.user_interests(interest_type);
CREATE INDEX IF NOT EXISTS idx_user_interests_display_order ON public.user_interests(display_order);
CREATE INDEX IF NOT EXISTS idx_user_interests_interest_value ON public.user_interests(interest_value);

-- Notifications indexes
CREATE INDEX IF NOT EXISTS idx_notifications_event_id ON public.notifications(event_id);
CREATE INDEX IF NOT EXISTS idx_notifications_related_user_id ON public.notifications(related_user_id);

-- ==============================================
-- ADD CONSTRAINTS
-- ==============================================

-- Add check constraint to ensure at least one of interest or interest_value is provided
ALTER TABLE public.user_interests 
DROP CONSTRAINT IF EXISTS check_interest_not_null;

ALTER TABLE public.user_interests 
ADD CONSTRAINT check_interest_not_null 
CHECK (interest IS NOT NULL OR interest_value IS NOT NULL);

-- ==============================================
-- ADD COMMENTS
-- ==============================================

-- Events table comments
COMMENT ON COLUMN public.events.is_hybrid IS 'Whether the event is hybrid (both in-person and virtual)';

-- Profiles table comments
COMMENT ON COLUMN public.profiles.email IS 'User email address - can be used for display purposes';
COMMENT ON COLUMN public.profiles.user_id IS 'Reference to auth.users.id - duplicate of id column for compatibility';
COMMENT ON COLUMN public.profiles.instagram IS 'Instagram username or URL';
COMMENT ON COLUMN public.profiles.linkedin IS 'LinkedIn profile URL';
COMMENT ON COLUMN public.profiles.twitter IS 'Twitter username or URL';
COMMENT ON COLUMN public.profiles.username IS 'Unique username for the user';
COMMENT ON COLUMN public.profiles.website IS 'Personal or professional website URL';
COMMENT ON COLUMN public.profiles.youtube IS 'YouTube channel URL';

-- User interests table comments
COMMENT ON COLUMN public.user_interests.interest_value IS 'The actual interest value (e.g., "Technology", "Sports")';
COMMENT ON COLUMN public.user_interests.interest_type IS 'Type of interest (e.g., "preference", "skill", "hobby")';
COMMENT ON COLUMN public.user_interests.display_order IS 'Order for displaying interests in UI';
COMMENT ON COLUMN public.user_interests.interest IS 'Legacy interest column - use interest_value instead';

-- Notifications table comments
COMMENT ON COLUMN public.notifications.event_id IS 'Related event ID for event-specific notifications';
COMMENT ON COLUMN public.notifications.related_user_id IS 'Related user ID for user-specific notifications';

-- ==============================================
-- UPDATE TRIGGERS FOR updated_at COLUMNS
-- ==============================================

-- Create or replace the updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Add updated_at triggers to tables that have this column (only if they don't exist)
DO $$
BEGIN
    -- Profiles trigger
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_profiles_updated_at') THEN
        CREATE TRIGGER update_profiles_updated_at
            BEFORE UPDATE ON public.profiles
            FOR EACH ROW
            EXECUTE FUNCTION update_updated_at_column();
    END IF;

    -- User interests trigger
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_user_interests_updated_at') THEN
        CREATE TRIGGER update_user_interests_updated_at
            BEFORE UPDATE ON public.user_interests
            FOR EACH ROW
            EXECUTE FUNCTION update_updated_at_column();
    END IF;

    -- Notifications trigger
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_notifications_updated_at') THEN
        CREATE TRIGGER update_notifications_updated_at
            BEFORE UPDATE ON public.notifications
            FOR EACH ROW
            EXECUTE FUNCTION update_updated_at_column();
    END IF;

    -- Tickets trigger (if table exists)
    IF EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'tickets') THEN
        IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_tickets_updated_at') THEN
            CREATE TRIGGER update_tickets_updated_at
                BEFORE UPDATE ON public.tickets
                FOR EACH ROW
                EXECUTE FUNCTION update_updated_at_column();
        END IF;
    END IF;
END $$;
