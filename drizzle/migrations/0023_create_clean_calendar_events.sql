CREATE TABLE public.clean_calendar_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL DEFAULT auth.uid(),
  author_name text NOT NULL DEFAULT 'Neighbor',
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'Community',
  location text NOT NULL DEFAULT '',
  link text NOT NULL DEFAULT '',
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  all_day boolean NOT NULL DEFAULT false,
  visible boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX clean_calendar_events_starts_at_idx ON public.clean_calendar_events (starts_at);
CREATE INDEX clean_calendar_events_ends_at_idx ON public.clean_calendar_events (ends_at);
CREATE INDEX clean_calendar_events_author_idx ON public.clean_calendar_events (author_id);

ALTER TABLE public.clean_calendar_events ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.clean_calendar_events TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.clean_calendar_events TO authenticated;
GRANT ALL ON public.clean_calendar_events TO service_role;

CREATE POLICY "Visitors read visible calendar events" ON public.clean_calendar_events
  FOR SELECT TO anon USING (visible);
CREATE POLICY "Signed-in users read visible and own calendar events" ON public.clean_calendar_events
  FOR SELECT TO authenticated USING (visible OR author_id = (select auth.uid()));
CREATE POLICY "Signed-in users add calendar events as themselves" ON public.clean_calendar_events
  FOR INSERT TO authenticated WITH CHECK (author_id = (select auth.uid()));
CREATE POLICY "Authors update their own calendar events" ON public.clean_calendar_events
  FOR UPDATE TO authenticated USING (author_id = (select auth.uid())) WITH CHECK (author_id = (select auth.uid()));
CREATE POLICY "Authors delete their own calendar events" ON public.clean_calendar_events
  FOR DELETE TO authenticated USING (author_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.clean_calendar_validate_event()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.title := btrim(NEW.title);
  NEW.author_name := btrim(NEW.author_name);
  NEW.description := btrim(NEW.description);
  NEW.location := btrim(NEW.location);
  NEW.link := btrim(NEW.link);
  IF char_length(NEW.title) < 3 OR char_length(NEW.title) > 140 THEN
    RAISE EXCEPTION 'Event title must be 3 to 140 characters';
  END IF;
  IF char_length(NEW.author_name) < 2 OR char_length(NEW.author_name) > 80 THEN
    RAISE EXCEPTION 'Display name must be 2 to 80 characters';
  END IF;
  IF char_length(NEW.description) > 2000 THEN
    RAISE EXCEPTION 'Event description must be 2000 characters or fewer';
  END IF;
  IF char_length(NEW.location) > 200 THEN
    RAISE EXCEPTION 'Event location must be 200 characters or fewer';
  END IF;
  IF NEW.link <> '' AND (NEW.link !~* '^https?://[^\s]+$' OR char_length(NEW.link) > 500) THEN
    RAISE EXCEPTION 'Event link must be a web address starting with http or https';
  END IF;
  IF NEW.category NOT IN ('Council & Commissions','Community','Deadline','Workshop','Campaign','Other') THEN
    RAISE EXCEPTION 'Unknown event category';
  END IF;
  IF NEW.ends_at < NEW.starts_at THEN
    RAISE EXCEPTION 'Event end must not be before its start';
  END IF;
  IF TG_OP = 'UPDATE' THEN
    NEW.author_id := OLD.author_id;
    NEW.created_at := OLD.created_at;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER clean_calendar_validate_event
  BEFORE INSERT OR UPDATE ON public.clean_calendar_events
  FOR EACH ROW EXECUTE FUNCTION public.clean_calendar_validate_event();