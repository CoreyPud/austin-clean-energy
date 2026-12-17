DROP POLICY IF EXISTS "Members view listing photos and their own uploads" ON storage.objects;
DROP POLICY IF EXISTS "Visitors view photos of visible marketplace listings" ON storage.objects;

CREATE POLICY "Members read their own marketplace photos" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'marketplace-photos' AND owner_id = (select auth.uid())::text);