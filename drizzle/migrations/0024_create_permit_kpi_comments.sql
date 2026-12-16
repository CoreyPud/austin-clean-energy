CREATE TABLE public.permit_kpi_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id text NOT NULL,
  author_name text NOT NULL,
  body text NOT NULL,
  visible boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX permit_kpi_comments_item_idx ON public.permit_kpi_comments (item_id, created_at);
GRANT SELECT, INSERT ON public.permit_kpi_comments TO anon, authenticated;
GRANT ALL ON public.permit_kpi_comments TO service_role;
ALTER TABLE public.permit_kpi_comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read shown KPI comments" ON public.permit_kpi_comments
  FOR SELECT TO anon, authenticated USING (visible);
CREATE POLICY "Anyone can post a KPI comment" ON public.permit_kpi_comments
  FOR INSERT TO anon, authenticated WITH CHECK (visible);

CREATE OR REPLACE FUNCTION public.permit_kpi_validate_comment() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.author_name := btrim(NEW.author_name);
  NEW.body := btrim(NEW.body);
  NEW.visible := true;
  NEW.created_at := now();
  IF NEW.item_id !~ '^(row-[0-9]{1,4}|general)$' THEN RAISE EXCEPTION 'Unknown line item'; END IF;
  IF char_length(NEW.author_name) < 2 OR char_length(NEW.author_name) > 80 THEN RAISE EXCEPTION 'Name must be 2 to 80 characters'; END IF;
  IF char_length(NEW.body) < 1 OR char_length(NEW.body) > 2000 THEN RAISE EXCEPTION 'Comment must be 1 to 2000 characters'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER permit_kpi_comments_validate BEFORE INSERT ON public.permit_kpi_comments
  FOR EACH ROW EXECUTE FUNCTION public.permit_kpi_validate_comment();