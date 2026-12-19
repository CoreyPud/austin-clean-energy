CREATE TABLE public.crm_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  phone text NOT NULL DEFAULT '' CHECK (char_length(phone) <= 40),
  email text NOT NULL DEFAULT '' CHECK (char_length(email) <= 255),
  status text NOT NULL DEFAULT 'New lead' CHECK (status IN ('New lead','Contacted','Site visit scheduled','Proposal sent','Negotiating','Won','Lost','On hold')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX crm_contacts_user_created_idx ON public.crm_contacts (user_id, created_at DESC, id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_contacts TO authenticated;
GRANT ALL ON public.crm_contacts TO service_role;
ALTER TABLE public.crm_contacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read their contacts" ON public.crm_contacts FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Owners add their contacts" ON public.crm_contacts FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owners edit their contacts" ON public.crm_contacts FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owners delete their contacts" ON public.crm_contacts FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE FUNCTION public.crm_touch_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at := now();
  NEW.user_id := OLD.user_id;
  NEW.created_at := OLD.created_at;
  RETURN NEW;
END $$;
CREATE TRIGGER crm_contacts_touch BEFORE UPDATE ON public.crm_contacts FOR EACH ROW EXECUTE FUNCTION public.crm_touch_updated_at();

CREATE TABLE public.crm_contact_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id uuid NOT NULL REFERENCES public.crm_contacts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 4000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX crm_contact_notes_contact_idx ON public.crm_contact_notes (contact_id, created_at, id);
CREATE INDEX crm_contact_notes_user_idx ON public.crm_contact_notes (user_id, created_at, id);
GRANT SELECT, INSERT, DELETE ON public.crm_contact_notes TO authenticated;
GRANT ALL ON public.crm_contact_notes TO service_role;
ALTER TABLE public.crm_contact_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read their contact notes" ON public.crm_contact_notes FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Owners add notes to their contacts" ON public.crm_contact_notes FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()) AND contact_id IN (SELECT id FROM public.crm_contacts WHERE user_id = (select auth.uid())));
CREATE POLICY "Owners delete their contact notes" ON public.crm_contact_notes FOR DELETE TO authenticated USING (user_id = (select auth.uid()));