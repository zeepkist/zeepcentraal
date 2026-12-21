SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '120s';
SELECT pg_advisory_xact_lock(1953744431,kind) FROM generate_series(0,2) kind;
TRUNCATE public.track_tournament_overall_standing, public.track_tournament_overall_period;
ALTER TABLE public.track_tournament_overall_standing
 DROP CONSTRAINT track_tournament_overall_standing_type_fkey,
 DROP CONSTRAINT track_tournament_overall_standing_pkey;
DROP INDEX public.track_tournament_overall_order;
ALTER TABLE public.track_tournament_overall_period
 DROP CONSTRAINT track_tournament_overall_period_pkey,
 DROP CONSTRAINT track_tournament_overall_period_eligible_event_count_check,
 ALTER period_start DROP NOT NULL, ALTER period_end DROP NOT NULL,
 ADD PRIMARY KEY(type),
 ADD CONSTRAINT track_tournament_overall_period_eligible_event_count_check CHECK(eligible_event_count BETWEEN 0 AND CASE WHEN type=0 THEN 12 WHEN type=2 THEN 30 ELSE 6 END);
DROP FUNCTION public.track_tournament_overall_period_live_standings(public.track_tournament_overall_period),
 public.track_tournament_overall_period_updated_at(public.track_tournament_overall_period);
ALTER TABLE public.track_tournament_overall_standing DROP COLUMN period_start,
 ADD PRIMARY KEY(type,id_user),
 ADD CONSTRAINT track_tournament_overall_standing_type_fkey FOREIGN KEY(type) REFERENCES public.track_tournament_overall_period(type);
CREATE INDEX track_tournament_overall_order ON public.track_tournament_overall_standing(type,total_points DESC,id_user);
DROP FUNCTION zc_private.refresh_track_tournament_overall(integer,timestamptz), zc_private.track_season(integer,timestamptz);
CREATE OR REPLACE FUNCTION zc_private.refresh_track_tournament_overall(p_type integer) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF p_type NOT IN (0,1,2) OR p_type IS NULL THEN RAISE EXCEPTION 'invalid tournament type'; END IF;
 PERFORM pg_advisory_xact_lock(1953744431,p_type);
 -- Select periods globally; hiding a level must not bring older periods back.
 WITH eligible AS MATERIALIZED (
  SELECT id,start_at,end_at FROM public.track_tournament
  WHERE type=p_type AND finalized_at IS NOT NULL AND overall_competitive
  ORDER BY end_at DESC,id DESC LIMIT CASE WHEN p_type=0 THEN 12 WHEN p_type=2 THEN 30 ELSE 6 END
 )
 INSERT INTO public.track_tournament_overall_period(type,eligible_event_count,period_start,period_end,last_updated_at)
 SELECT p_type,count(*)::integer,min(start_at),max(end_at),clock_timestamp() FROM eligible
 ON CONFLICT(type) DO UPDATE SET eligible_event_count=excluded.eligible_event_count,
 period_start=excluded.period_start,period_end=excluded.period_end,last_updated_at=excluded.last_updated_at;

 DELETE FROM public.track_tournament_overall_standing WHERE type=p_type;
 WITH eligible AS MATERIALIZED (
  SELECT id,id_level FROM public.track_tournament
  WHERE type=p_type AND finalized_at IS NOT NULL AND overall_competitive
  ORDER BY end_at DESC,id DESC LIMIT CASE WHEN p_type=0 THEN 12 WHEN p_type=2 THEN 30 ELSE 6 END
 ), totals AS (
  SELECT r.id_user,sum(r.points)::integer AS points,count(DISTINCT r.id_tournament)::integer AS events
  FROM eligible e JOIN public.level l ON l.id=e.id_level AND l.publicly_visible
  JOIN public.track_tournament_result r ON r.id_tournament=e.id
  GROUP BY r.id_user HAVING sum(r.points)>0
 )
 INSERT INTO public.track_tournament_overall_standing(type,id_user,total_points,events_played,rank)
 SELECT p_type,id_user,points,events,rank() OVER(ORDER BY points DESC)::integer FROM totals;
END $$;
REVOKE ALL ON FUNCTION zc_private.refresh_track_tournament_overall(integer) FROM PUBLIC,zeepcentraal_graphql;

CREATE OR REPLACE FUNCTION zc_private.tg_track_tournament_overall_events() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE kind integer;
BEGIN
 IF TG_OP='UPDATE' THEN
  FOR kind IN SELECT DISTINCT type FROM (
   SELECT n.type FROM new_events n JOIN old_events o USING(id)
   WHERE (n.finalized_at IS NOT NULL OR o.finalized_at IS NOT NULL)
    AND ROW(n.finalized_at,n.overall_competitive,n.end_at,n.start_at,n.id_level,n.type)
     IS DISTINCT FROM ROW(o.finalized_at,o.overall_competitive,o.end_at,o.start_at,o.id_level,o.type)
   UNION SELECT o.type FROM old_events o JOIN new_events n USING(id)
   WHERE o.finalized_at IS NOT NULL AND o.type<>n.type
  ) changed ORDER BY type LOOP PERFORM zc_private.refresh_track_tournament_overall(kind); END LOOP;
 ELSIF TG_OP='INSERT' THEN
  FOR kind IN SELECT DISTINCT type FROM new_events WHERE finalized_at IS NOT NULL ORDER BY type
  LOOP PERFORM zc_private.refresh_track_tournament_overall(kind); END LOOP;
 ELSE
  FOR kind IN SELECT DISTINCT type FROM old_events WHERE finalized_at IS NOT NULL ORDER BY type
  LOOP PERFORM zc_private.refresh_track_tournament_overall(kind); END LOOP;
 END IF;
 RETURN NULL;
END $$;
CREATE OR REPLACE FUNCTION zc_private.tg_track_tournament_overall_results() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE kind integer;
BEGIN
 FOR kind IN SELECT DISTINCT t.type FROM old_results r JOIN public.track_tournament t ON t.id=r.id_tournament
 WHERE t.finalized_at IS NOT NULL ORDER BY t.type
 LOOP PERFORM zc_private.refresh_track_tournament_overall(kind); END LOOP;
 RETURN NULL;
END $$;
CREATE OR REPLACE FUNCTION zc_private.tg_track_tournament_overall_visibility() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE kind integer;
BEGIN
 FOR kind IN SELECT DISTINCT t.type FROM public.track_tournament t
 JOIN new_levels n ON n.id=t.id_level JOIN old_levels o ON o.id=n.id
 WHERE n.publicly_visible IS DISTINCT FROM o.publicly_visible AND t.finalized_at IS NOT NULL ORDER BY t.type
 LOOP PERFORM zc_private.refresh_track_tournament_overall(kind); END LOOP;
 RETURN NULL;
END $$;
SELECT zc_private.refresh_track_tournament_overall(kind) FROM generate_series(0,2) kind;
