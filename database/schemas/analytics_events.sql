-- ====================================================================
-- Builtbyus Studio: Supabase Database Schema for Analytics
-- ====================================================================

CREATE TABLE IF NOT EXISTS public.analytics_events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  visitor_id TEXT NOT NULL,
  path TEXT NOT NULL
);

-- Constraints
ALTER TABLE public.analytics_events ADD CONSTRAINT chk_analytics_path
  CHECK (length(trim(path)) >= 1 AND length(trim(path)) <= 255);

ALTER TABLE public.analytics_events ADD CONSTRAINT chk_analytics_visitor_id
  CHECK (length(trim(visitor_id)) >= 1 AND length(trim(visitor_id)) <= 100);

-- Trigger to force created_at and trim
CREATE OR REPLACE FUNCTION public.enforce_analytics_defaults()
RETURNS TRIGGER AS $$
BEGIN
  NEW.created_at := NOW();
  NEW.visitor_id := trim(NEW.visitor_id);
  NEW.path := trim(NEW.path);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_enforce_analytics_defaults ON public.analytics_events;
CREATE TRIGGER trg_enforce_analytics_defaults
BEFORE INSERT ON public.analytics_events
FOR EACH ROW
EXECUTE FUNCTION public.enforce_analytics_defaults();

-- RLS
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow anonymous insert" ON public.analytics_events;
DROP POLICY IF EXISTS "Allow authenticated insert" ON public.analytics_events;
DROP POLICY IF EXISTS "Allow authenticated read" ON public.analytics_events;

REVOKE ALL ON public.analytics_events FROM anon, authenticated;
REVOKE USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;

GRANT ALL ON public.analytics_events TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

CREATE INDEX IF NOT EXISTS idx_analytics_events_created_at ON public.analytics_events (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_events_visitor_id ON public.analytics_events (visitor_id);
