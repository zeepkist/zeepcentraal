ALTER TABLE public.live_query_invalidations ALTER COLUMN created_at SET DEFAULT clock_timestamp();
