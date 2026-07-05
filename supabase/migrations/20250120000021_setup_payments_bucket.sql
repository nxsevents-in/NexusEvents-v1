-- Setup payments bucket for payment screenshots
-- This ensures payment screenshots can be uploaded and accessed properly

-- Create payments bucket if it doesn't exist
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'payments',
    'payments',
    true,
    5242880, -- 5MB limit
    ARRAY['image/jpeg', 'image/png', 'image/jpg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
    public = true,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];

-- Create RLS policies for payments bucket
DO $$
BEGIN
    -- Policy to allow authenticated users to upload payment screenshots
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Allow authenticated uploads to payments') THEN
        CREATE POLICY "Allow authenticated uploads to payments"
        ON storage.objects FOR INSERT TO authenticated 
        WITH CHECK (bucket_id = 'payments' AND auth.uid() IS NOT NULL);
    END IF;

    -- Policy to allow public read access to payment screenshots
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Allow public read access to payments') THEN
        CREATE POLICY "Allow public read access to payments"
        ON storage.objects FOR SELECT USING (bucket_id = 'payments');
    END IF;

    -- Policy to allow authenticated users to update their own payment screenshots
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Allow authenticated updates to own payments') THEN
        CREATE POLICY "Allow authenticated updates to own payments"
        ON storage.objects FOR UPDATE TO authenticated 
        USING (bucket_id = 'payments' AND auth.uid() = owner) 
        WITH CHECK (bucket_id = 'payments' AND auth.uid() = owner);
    END IF;

    -- Policy to allow authenticated users to delete their own payment screenshots
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Allow authenticated deletes to own payments') THEN
        CREATE POLICY "Allow authenticated deletes to own payments"
        ON storage.objects FOR DELETE TO authenticated 
        USING (bucket_id = 'payments' AND auth.uid() = owner);
    END IF;

    -- Policy to allow event hosts to view payment screenshots for their events
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Allow event hosts to view payment screenshots') THEN
        CREATE POLICY "Allow event hosts to view payment screenshots"
        ON storage.objects FOR SELECT TO authenticated 
        USING (
            bucket_id = 'payments' AND
            EXISTS (
                SELECT 1 FROM public.events e
                WHERE e.id::text = (storage.foldername(name))[2]
                AND (e.creator_id = auth.uid() OR EXISTS (
                    SELECT 1 FROM public.event_hosts eh 
                    WHERE eh.event_id = e.id AND eh.user_id = auth.uid()
                ))
            )
        );
    END IF;
END $$;

-- Create function to ensure payments bucket exists
CREATE OR REPLACE FUNCTION ensure_payments_bucket()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Check if payments bucket exists
    IF EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'payments') THEN
        RETURN TRUE;
    ELSE
        -- Try to create the bucket
        INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
        VALUES (
            'payments',
            'payments',
            true,
            5242880, -- 5MB limit
            ARRAY['image/jpeg', 'image/png', 'image/jpg', 'image/webp']
        );
        RETURN TRUE;
    END IF;
EXCEPTION
    WHEN OTHERS THEN
        RETURN FALSE;
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION ensure_payments_bucket() TO authenticated;

-- Add comment
COMMENT ON FUNCTION ensure_payments_bucket() IS 'Ensures the payments bucket exists for payment screenshot uploads';
