-- Fix storage bucket permissions and CORS for event-images
-- This should resolve image display issues

-- Update the event-images bucket to ensure it's public and has proper settings
UPDATE storage.buckets 
SET 
    public = true,
    file_size_limit = 10485760, -- 10MB
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/jpg', 'image/webp', 'image/gif']
WHERE id = 'event-images';

-- Ensure the bucket exists (in case it doesn't)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'event-images',
    'event-images',
    true,
    10485760, -- 10MB limit
    ARRAY['image/jpeg', 'image/png', 'image/jpg', 'image/webp', 'image/gif']
) ON CONFLICT (id) DO UPDATE SET
    public = true,
    file_size_limit = 10485760,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/jpg', 'image/webp', 'image/gif'];

-- Drop existing policies and recreate them to ensure they're correct
DROP POLICY IF EXISTS "Anyone can view event images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload event images" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own event images" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own event images" ON storage.objects;

-- Create proper RLS policies for event-images bucket
CREATE POLICY "Anyone can view event images" ON storage.objects
    FOR SELECT USING (bucket_id = 'event-images');

CREATE POLICY "Authenticated users can upload event images" ON storage.objects
    FOR INSERT WITH CHECK (
        bucket_id = 'event-images' 
        AND auth.role() = 'authenticated'
    );

CREATE POLICY "Authenticated users can update event images" ON storage.objects
    FOR UPDATE USING (
        bucket_id = 'event-images' 
        AND auth.role() = 'authenticated'
    );

CREATE POLICY "Authenticated users can delete event images" ON storage.objects
    FOR DELETE USING (
        bucket_id = 'event-images' 
        AND auth.role() = 'authenticated'
    );

-- Intentionally no COMMENT ON storage.buckets: Supabase owns managed storage tables.
