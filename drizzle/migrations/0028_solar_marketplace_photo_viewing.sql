CREATE INDEX marketplace_listings_photos_idx ON public.marketplace_listings USING gin (photos);

DROP POLICY "Members read their own marketplace photos" ON storage.objects;

CREATE POLICY "Visitors view photos of visible marketplace listings" ON storage.objects FOR SELECT TO anon
  USING (bucket_id = 'marketplace-photos' AND EXISTS (
    SELECT 1 FROM public.marketplace_listings l WHERE l.visible AND l.photos @> ARRAY[name]));

CREATE POLICY "Members view listing photos and their own uploads" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'marketplace-photos' AND (
    (storage.foldername(name))[1] = (select auth.uid())::text
    OR EXISTS (SELECT 1 FROM public.marketplace_listings l WHERE l.visible AND l.photos @> ARRAY[name])));