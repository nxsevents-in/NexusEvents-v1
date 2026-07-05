-- Create storage buckets for event images and profile pictures
-- These buckets are needed for image uploads to work properly

-- Create event-images bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'event-images',
    'event-images',
    true,
    10485760, -- 10MB limit
    ARRAY['image/jpeg', 'image/png', 'image/jpg', 'image/webp', 'image/gif']
) ON CONFLICT (id) DO NOTHING;

-- Create profile-image bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'profile-image',
    'profile-image',
    true,
    5242880, -- 5MB limit
    ARRAY['image/jpeg', 'image/png', 'image/jpg', 'image/webp', 'image/gif']
) ON CONFLICT (id) DO NOTHING;

-- Create RLS policies for event-images bucket
CREATE POLICY "Anyone can view event images" ON storage.objects
    FOR SELECT USING (bucket_id = 'event-images');

CREATE POLICY "Authenticated users can upload event images" ON storage.objects
    FOR INSERT WITH CHECK (
        bucket_id = 'event-images' 
        AND auth.role() = 'authenticated'
    );

CREATE POLICY "Users can update their own event images" ON storage.objects
    FOR UPDATE USING (
        bucket_id = 'event-images' 
        AND auth.role() = 'authenticated'
    );

CREATE POLICY "Users can delete their own event images" ON storage.objects
    FOR DELETE USING (
        bucket_id = 'event-images' 
        AND auth.role() = 'authenticated'
    );

-- Create RLS policies for profile-image bucket
CREATE POLICY "Anyone can view profile images" ON storage.objects
    FOR SELECT USING (bucket_id = 'profile-image');

CREATE POLICY "Users can upload their own profile images" ON storage.objects
    FOR INSERT WITH CHECK (
        bucket_id = 'profile-image' 
        AND auth.role() = 'authenticated'
    );

CREATE POLICY "Users can update their own profile images" ON storage.objects
    FOR UPDATE USING (
        bucket_id = 'profile-image' 
        AND auth.role() = 'authenticated'
    );

CREATE POLICY "Users can delete their own profile images" ON storage.objects
    FOR DELETE USING (
        bucket_id = 'profile-image' 
        AND auth.role() = 'authenticated'
    );

-- Intentionally no COMMENT ON storage.buckets: Supabase owns managed storage tables.
