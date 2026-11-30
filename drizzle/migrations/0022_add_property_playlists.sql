CREATE TABLE public.property_playlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 120),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX property_playlists_user_name_idx
  ON public.property_playlists (user_id, lower(trim(name)));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.property_playlists TO authenticated;
GRANT ALL ON public.property_playlists TO service_role;

ALTER TABLE public.property_playlists ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners read playlists"
  ON public.property_playlists FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Owners insert playlists"
  ON public.property_playlists FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Owners update playlists"
  ON public.property_playlists FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Owners delete playlists"
  ON public.property_playlists FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE TABLE public.property_playlist_items (
  playlist_id uuid NOT NULL REFERENCES public.property_playlists(id) ON DELETE CASCADE,
  assessment_id uuid NOT NULL REFERENCES public.saved_assessments(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (playlist_id, assessment_id)
);

CREATE INDEX property_playlist_items_assessment_idx
  ON public.property_playlist_items (assessment_id);

GRANT SELECT, INSERT, DELETE ON public.property_playlist_items TO authenticated;
GRANT ALL ON public.property_playlist_items TO service_role;

ALTER TABLE public.property_playlist_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners read playlist items"
  ON public.property_playlist_items FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.property_playlists p
      WHERE p.id = playlist_id AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "Owners insert playlist items"
  ON public.property_playlist_items FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.property_playlists p
      WHERE p.id = playlist_id AND p.user_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM public.saved_assessments a
      WHERE a.id = assessment_id AND a.user_id = auth.uid()
    )
  );

CREATE POLICY "Owners delete playlist items"
  ON public.property_playlist_items FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.property_playlists p
      WHERE p.id = playlist_id AND p.user_id = auth.uid()
    )
  );