-- Debug migration to help identify image upload issues
-- This creates a simple function to test storage access

-- Create a function to test if we can access the event-images bucket
CREATE OR REPLACE FUNCTION test_storage_access()
RETURNS TABLE(
    bucket_exists BOOLEAN,
    bucket_public BOOLEAN,
    bucket_id TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        EXISTS(SELECT 1 FROM storage.buckets WHERE id = 'event-images') as bucket_exists,
        COALESCE((SELECT public FROM storage.buckets WHERE id = 'event-images'), false) as bucket_public,
        'event-images'::TEXT as bucket_id;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION test_storage_access() TO authenticated;

-- Add comment
COMMENT ON FUNCTION test_storage_access() IS 'Test function to check if event-images bucket exists and is public';
