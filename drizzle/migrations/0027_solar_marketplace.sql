CREATE TABLE public.marketplace_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL,
  seller_name text NOT NULL CHECK (char_length(seller_name) BETWEEN 2 AND 80),
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 120),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 4000),
  category text NOT NULL CHECK (category IN ('panels','inverters','batteries','racking','charge_controllers','ev_chargers','wiring_hardware','other')),
  condition text NOT NULL CHECK (condition IN ('new_surplus','like_new','used_working','for_parts')),
  price numeric(10,2) NOT NULL DEFAULT 0 CHECK (price >= 0 AND price <= 1000000),
  area text NOT NULL DEFAULT '' CHECK (char_length(area) <= 80),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','pending','sold')),
  photos text[] NOT NULL DEFAULT '{}',
  visible boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX marketplace_listings_seller_idx ON public.marketplace_listings (seller_id, created_at DESC);
CREATE INDEX marketplace_listings_created_idx ON public.marketplace_listings (created_at DESC, id);
CREATE INDEX marketplace_listings_price_idx ON public.marketplace_listings (price, id);

GRANT SELECT ON public.marketplace_listings TO anon, authenticated;
GRANT INSERT (seller_id, seller_name, title, description, category, condition, price, area, status, photos) ON public.marketplace_listings TO authenticated;
GRANT UPDATE (seller_name, title, description, category, condition, price, area, status, photos) ON public.marketplace_listings TO authenticated;
GRANT DELETE ON public.marketplace_listings TO authenticated;
GRANT ALL ON public.marketplace_listings TO service_role;
ALTER TABLE public.marketplace_listings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Visitors read visible listings" ON public.marketplace_listings FOR SELECT TO anon USING (visible);
CREATE POLICY "Members read visible or own listings" ON public.marketplace_listings FOR SELECT TO authenticated USING (visible OR seller_id = (select auth.uid()));
CREATE POLICY "Members post their own listings" ON public.marketplace_listings FOR INSERT TO authenticated WITH CHECK (seller_id = (select auth.uid()));
CREATE POLICY "Sellers edit their own listings" ON public.marketplace_listings FOR UPDATE TO authenticated USING (seller_id = (select auth.uid())) WITH CHECK (seller_id = (select auth.uid()));
CREATE POLICY "Sellers delete their own listings" ON public.marketplace_listings FOR DELETE TO authenticated USING (seller_id = (select auth.uid()));

CREATE FUNCTION public.marketplace_validate_listing() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE p text;
BEGIN
  NEW.seller_name := btrim(NEW.seller_name);
  NEW.title := btrim(NEW.title);
  NEW.description := btrim(NEW.description);
  NEW.area := btrim(NEW.area);
  IF coalesce(array_length(NEW.photos, 1), 0) > 6 THEN
    RAISE EXCEPTION 'A listing can have at most 6 photos';
  END IF;
  FOREACH p IN ARRAY NEW.photos LOOP
    IF p !~ ('^' || NEW.seller_id::text || '/[A-Za-z0-9._-]{1,120}$') THEN
      RAISE EXCEPTION 'Listing photos must be the seller''s own uploads';
    END IF;
  END LOOP;
  IF TG_OP = 'INSERT' THEN
    NEW.created_at := now();
  ELSE
    NEW.seller_id := OLD.seller_id;
    NEW.created_at := OLD.created_at;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER marketplace_validate_listing BEFORE INSERT OR UPDATE ON public.marketplace_listings
  FOR EACH ROW EXECUTE FUNCTION public.marketplace_validate_listing();

CREATE TABLE public.marketplace_inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.marketplace_listings(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL,
  buyer_id uuid NOT NULL,
  buyer_name text NOT NULL CHECK (char_length(buyer_name) BETWEEN 2 AND 80),
  buyer_email text NOT NULL CHECK (char_length(buyer_email) <= 255 AND buyer_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  buyer_phone text NOT NULL DEFAULT '' CHECK (char_length(buyer_phone) <= 30),
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 2000),
  wants_install_help boolean NOT NULL DEFAULT false,
  install_notes text NOT NULL DEFAULT '' CHECK (char_length(install_notes) <= 1000),
  notified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX marketplace_inquiries_listing_idx ON public.marketplace_inquiries (listing_id);
CREATE INDEX marketplace_inquiries_seller_idx ON public.marketplace_inquiries (seller_id, created_at DESC);
CREATE INDEX marketplace_inquiries_buyer_idx ON public.marketplace_inquiries (buyer_id, created_at DESC);

GRANT SELECT, DELETE ON public.marketplace_inquiries TO authenticated;
GRANT INSERT (listing_id, seller_id, buyer_id, buyer_name, buyer_email, buyer_phone, message, wants_install_help, install_notes) ON public.marketplace_inquiries TO authenticated;
GRANT ALL ON public.marketplace_inquiries TO service_role;
ALTER TABLE public.marketplace_inquiries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Buyer and seller read their messages" ON public.marketplace_inquiries FOR SELECT TO authenticated
  USING (buyer_id = (select auth.uid()) OR seller_id = (select auth.uid()));
CREATE POLICY "Members send their own messages" ON public.marketplace_inquiries FOR INSERT TO authenticated
  WITH CHECK (buyer_id = (select auth.uid()));
CREATE POLICY "Buyer and seller delete their messages" ON public.marketplace_inquiries FOR DELETE TO authenticated
  USING (buyer_id = (select auth.uid()) OR seller_id = (select auth.uid()));

CREATE FUNCTION public.marketplace_validate_inquiry() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE l record;
BEGIN
  SELECT seller_id, status INTO l FROM public.marketplace_listings WHERE id = NEW.listing_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'This listing is no longer available'; END IF;
  IF l.status = 'sold' THEN RAISE EXCEPTION 'This item has already been sold'; END IF;
  IF l.seller_id = NEW.buyer_id THEN RAISE EXCEPTION 'You cannot message yourself about your own listing'; END IF;
  NEW.seller_id := l.seller_id;
  NEW.buyer_name := btrim(NEW.buyer_name);
  NEW.buyer_email := lower(btrim(NEW.buyer_email));
  NEW.buyer_phone := btrim(NEW.buyer_phone);
  NEW.message := btrim(NEW.message);
  NEW.install_notes := CASE WHEN NEW.wants_install_help THEN btrim(NEW.install_notes) ELSE '' END;
  NEW.notified_at := NULL;
  NEW.created_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER marketplace_validate_inquiry BEFORE INSERT ON public.marketplace_inquiries
  FOR EACH ROW EXECUTE FUNCTION public.marketplace_validate_inquiry();

CREATE POLICY "Members read their own marketplace photos" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'marketplace-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Members upload their own marketplace photos" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'marketplace-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Members delete their own marketplace photos" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'marketplace-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);