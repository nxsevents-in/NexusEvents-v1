-- Ensure the certificates bucket exists and is public
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'certificates',
  'certificates',
  true,
  5242880, -- 5MB limit
  ARRAY['image/jpeg', 'image/png', 'image/jpg', 'image/webp', 'image/heic', 'image/heif']
) ON CONFLICT (id) DO UPDATE SET 
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Policy to allow creators and authorized hosts to upload certificates
-- Path format: [event_id]/certificate_[timestamp].[ext]
CREATE POLICY "Authorized users can upload certificates" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'certificates' AND
    (
      EXISTS (
        SELECT 1 FROM public.events e
        WHERE e.id::text = (storage.foldername(name))[1]
        AND (
          e.creator_id = auth.uid() OR
          EXISTS (
            SELECT 1 FROM public.event_hosts eh
            WHERE eh.event_id = e.id 
            AND eh.user_id = auth.uid() 
            AND (eh.permissions->>'can_edit')::boolean = true
          )
        )
      )
    )
  );

-- Policy to allow creators and hosts to update/delete certificates
CREATE POLICY "Authorized users can manage certificates" ON storage.objects
  FOR ALL USING (
    bucket_id = 'certificates' AND
    (
      EXISTS (
        SELECT 1 FROM public.events e
        WHERE e.id::text = (storage.foldername(name))[1]
        AND (
          e.creator_id = auth.uid() OR
          EXISTS (
            SELECT 1 FROM public.event_hosts eh
            WHERE eh.event_id = e.id 
            AND eh.user_id = auth.uid() 
            AND (eh.permissions->>'can_edit')::boolean = true
          )
        )
      )
    )
  );

-- Policy to allow anyone to read certificates so they can be displayed to attendees
CREATE POLICY "Anyone can view certificates" ON storage.objects
  FOR SELECT USING (bucket_id = 'certificates');
