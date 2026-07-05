-- Create payments storage bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'payments',
  'payments',
  true,
  5242880, -- 5MB limit
  ARRAY['image/jpeg', 'image/png', 'image/jpg', 'image/webp']
) ON CONFLICT (id) DO NOTHING;

-- Create RLS policies for payments bucket
CREATE POLICY "Users can upload their own payment screenshots" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'payments' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can view their own payment screenshots" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'payments' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Event hosts can view payment screenshots for their events" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'payments' AND
    EXISTS (
      SELECT 1 FROM events e
      JOIN event_attendees ea ON e.id = ea.event_id
      WHERE e.creator_id = auth.uid()
      AND ea.id::text = (storage.foldername(name))[2]
    )
  );

-- Allow public read access to payment screenshots (for hosts to view)
CREATE POLICY "Public read access to payment screenshots" ON storage.objects
  FOR SELECT USING (bucket_id = 'payments');

-- Allow authenticated users to update their own payment screenshots
CREATE POLICY "Users can update their own payment screenshots" ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'payments' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );

-- Allow users to delete their own payment screenshots
CREATE POLICY "Users can delete their own payment screenshots" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'payments' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );
