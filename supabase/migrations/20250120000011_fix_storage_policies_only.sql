-- Fix storage bucket policies for event-images
-- This migration only handles RLS policies, not bucket creation/modification

-- Drop existing policies and recreate them to ensure they're correct
DROP POLICY IF EXISTS "Anyone can view event images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload event images" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own event images" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own event images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update event images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete event images" ON storage.objects;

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

-- Also fix profile-image bucket policies
DROP POLICY IF EXISTS "Anyone can view profile images" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload their own profile images" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own profile images" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own profile images" ON storage.objects;

CREATE POLICY "Anyone can view profile images" ON storage.objects
    FOR SELECT USING (bucket_id = 'profile-image');

CREATE POLICY "Authenticated users can upload profile images" ON storage.objects
    FOR INSERT WITH CHECK (
        bucket_id = 'profile-image' 
        AND auth.role() = 'authenticated'
    );

CREATE POLICY "Authenticated users can update profile images" ON storage.objects
    FOR UPDATE USING (
        bucket_id = 'profile-image' 
        AND auth.role() = 'authenticated'
    );

CREATE POLICY "Authenticated users can delete profile images" ON storage.objects
    FOR DELETE USING (
        bucket_id = 'profile-image' 
        AND auth.role() = 'authenticated'
    );
