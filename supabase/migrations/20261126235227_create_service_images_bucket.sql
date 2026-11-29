/*
# Create service-images storage bucket with policies

1. Purpose
   Permanent cloud storage for admin-uploaded clothing/service images.
   Images are displayed on the public customer website, so public read is intended.

2. Storage changes
   - New bucket `service-images` (public read, 5 MB file limit per object).
   - Allowed MIME types: image/jpeg, image/png, image/webp.

3. Security
   - Public SELECT on the bucket (product images are public website content).
   - INSERT/UPDATE/DELETE only for authenticated (admin) users, restricted to
     path prefix `service-images/` inside the bucket so one writer cannot
     touch another prefix.
   - anon gets no write access to storage objects.
*/
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'service-images',
  'service-images',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = true,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS "public_read_service_images" ON storage.objects;
CREATE POLICY "public_read_service_images"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'service-images');

DROP POLICY IF EXISTS "admin_insert_service_images" ON storage.objects;
CREATE POLICY "admin_insert_service_images"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'service-images'
  AND (storage.foldername(name))[1] = 'service-images'
);

DROP POLICY IF EXISTS "admin_update_service_images" ON storage.objects;
CREATE POLICY "admin_update_service_images"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'service-images'
  AND (storage.foldername(name))[1] = 'service-images'
)
WITH CHECK (
  bucket_id = 'service-images'
  AND (storage.foldername(name))[1] = 'service-images'
);

DROP POLICY IF EXISTS "admin_delete_service_images" ON storage.objects;
CREATE POLICY "admin_delete_service_images"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'service-images'
  AND (storage.foldername(name))[1] = 'service-images'
);
