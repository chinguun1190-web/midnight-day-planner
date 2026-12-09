CREATE TABLE public.user_snapshots (
  user_id uuid PRIMARY KEY,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.user_snapshots TO authenticated;
GRANT ALL ON public.user_snapshots TO service_role;
ALTER TABLE public.user_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own snapshot select" ON public.user_snapshots FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own snapshot insert" ON public.user_snapshots FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own snapshot update" ON public.user_snapshots FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);