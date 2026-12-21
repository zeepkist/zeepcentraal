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
 ALTER period_start SET NOT NULL, ALTER period_end SET NOT NULL,
 ADD PRIMARY KEY(type,period_start),
 ADD CONSTRAINT track_tournament_overall_period_eligible_event_count_check CHECK(eligible_event_count >= 0);
ALTER TABLE public.track_tournament_overall_standing
 ADD COLUMN period_start timestamptz NOT NULL,
 ADD PRIMARY KEY(type,period_start,id_user),
 ADD CONSTRAINT track_tournament_overall_standing_type_fkey FOREIGN KEY(type,period_start)
 REFERENCES public.track_tournament_overall_period(type,period_start) ON DELETE CASCADE;
CREATE INDEX track_tournament_overall_order ON public.track_tournament_overall_standing(type,period_start,total_points DESC,id_user);

CREATE FUNCTION zc_private.track_season(kind integer, starts timestamptz) RETURNS timestamptz
LANGUAGE sql IMMUTABLE STRICT AS $$
 SELECT date_trunc(CASE kind WHEN 0 THEN 'quarter' WHEN 1 THEN 'year' WHEN 2 THEN 'month' END, starts, 'UTC')
$$;

DROP FUNCTION zc_private.refresh_track_tournament_overall(integer);
CREATE FUNCTION zc_private.refresh_track_tournament_overall(kind integer, season timestamptz) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
 finish timestamptz := ((season AT TIME ZONE 'UTC') + CASE kind WHEN 0 THEN interval '3 months'
  WHEN 1 THEN interval '1 year' WHEN 2 THEN interval '1 month' END) AT TIME ZONE 'UTC';
BEGIN
 PERFORM pg_advisory_xact_lock(1953744431,kind);
 DELETE FROM public.track_tournament_overall_period WHERE type=kind AND period_start=season;
 INSERT INTO public.track_tournament_overall_period(type,period_start,period_end,eligible_event_count,last_updated_at)
 SELECT kind,season,finish,count(*) FILTER (WHERE finalized_at IS NOT NULL)::integer,clock_timestamp()
 FROM public.track_tournament
 WHERE type=kind AND start_at>=season AND start_at<finish AND (finalized_at IS NULL OR overall_competitive)
 HAVING count(*)>0;

 WITH totals AS (
  SELECT r.id_user,sum(r.points)::integer AS points,count(*)::integer AS events
  FROM public.track_tournament t JOIN public.level l ON l.id=t.id_level AND l.publicly_visible
  JOIN public.track_tournament_result r ON r.id_tournament=t.id
  WHERE t.type=kind AND t.start_at>=season AND t.start_at<finish AND t.finalized_at IS NOT NULL AND t.overall_competitive
  GROUP BY r.id_user HAVING sum(r.points)>0
 )
 INSERT INTO public.track_tournament_overall_standing(type,id_user,total_points,events_played,rank,period_start)
 SELECT kind,id_user,points,events,rank() OVER(ORDER BY points DESC)::integer,season FROM totals;
END $$;
REVOKE ALL ON FUNCTION zc_private.refresh_track_tournament_overall(integer,timestamptz) FROM PUBLIC,zeepcentraal_graphql;

-- Read both sources in the same snapshot. An expired event stays live until rotation commits.
CREATE FUNCTION public.track_tournament_overall_period_live_standings(p public.track_tournament_overall_period)
RETURNS SETOF public.track_tournament_overall_standing LANGUAGE sql STABLE AS $$
 WITH contributions AS (
  SELECT id_user,total_points,events_played FROM public.track_tournament_overall_standing
  WHERE type=p.type AND period_start=p.period_start
  UNION ALL
  SELECT r.id_user,r.points,1 FROM public.track_tournament t
  JOIN public.level l ON l.id=t.id_level AND l.publicly_visible
  JOIN public.track_tournament_result r ON r.id_tournament=t.id
  WHERE t.type=p.type AND t.start_at>=p.period_start AND t.start_at<p.period_end
   AND t.start_at<=now() AND t.finalized_at IS NULL
 )
 SELECT p.type,id_user,sum(total_points)::integer,sum(events_played)::integer,
  rank() OVER(ORDER BY sum(total_points) DESC)::integer,p.period_start
 FROM contributions GROUP BY id_user HAVING sum(total_points)>0
 ORDER BY sum(total_points) DESC,id_user
$$;
COMMENT ON FUNCTION public.track_tournament_overall_period_live_standings(public.track_tournament_overall_period) IS '@behavior +order';
CREATE FUNCTION public.track_tournament_overall_period_updated_at(p public.track_tournament_overall_period)
RETURNS timestamptz LANGUAGE sql STABLE AS $$
 SELECT greatest(p.last_updated_at,max(coalesce(r.date_updated,r.date_created)))
 FROM public.track_tournament t JOIN public.track_tournament_result r ON r.id_tournament=t.id
 WHERE t.type=p.type AND t.start_at>=p.period_start AND t.start_at<p.period_end
  AND t.start_at<=now() AND t.finalized_at IS NULL
$$;
REVOKE ALL ON FUNCTION public.track_tournament_overall_period_live_standings(public.track_tournament_overall_period),
 public.track_tournament_overall_period_updated_at(public.track_tournament_overall_period) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.track_tournament_overall_period_live_standings(public.track_tournament_overall_period),
 public.track_tournament_overall_period_updated_at(public.track_tournament_overall_period) TO zeepcentraal_graphql;
CREATE OR REPLACE FUNCTION zc_private.tg_track_tournament_overall_events() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE item record;
BEGIN
 IF TG_OP='UPDATE' THEN
  FOR item IN SELECT DISTINCT type,zc_private.track_season(type,start_at) AS season FROM (SELECT type,start_at FROM new_events UNION ALL SELECT type,start_at FROM old_events) affected ORDER BY 1,2
 LOOP PERFORM zc_private.refresh_track_tournament_overall(item.type,item.season); END LOOP;
 ELSIF TG_OP='INSERT' THEN
  FOR item IN SELECT DISTINCT type,zc_private.track_season(type,start_at) AS season FROM (SELECT type,start_at FROM new_events) affected ORDER BY 1,2
 LOOP PERFORM zc_private.refresh_track_tournament_overall(item.type,item.season); END LOOP;
 ELSE
  FOR item IN SELECT DISTINCT type,zc_private.track_season(type,start_at) AS season FROM (SELECT type,start_at FROM old_events) affected ORDER BY 1,2
 LOOP PERFORM zc_private.refresh_track_tournament_overall(item.type,item.season); END LOOP;
 END IF;
 RETURN NULL;
END $$;
CREATE OR REPLACE FUNCTION zc_private.tg_track_tournament_overall_results() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE item record;
BEGIN
 FOR item IN SELECT DISTINCT type,zc_private.track_season(type,start_at) AS season FROM (SELECT t.type,t.start_at FROM old_results r JOIN public.track_tournament t ON t.id=r.id_tournament WHERE t.finalized_at IS NOT NULL) affected ORDER BY 1,2
 LOOP PERFORM zc_private.refresh_track_tournament_overall(item.type,item.season); END LOOP;
 RETURN NULL;
END $$;
CREATE OR REPLACE FUNCTION zc_private.tg_track_tournament_overall_visibility() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE item record;
BEGIN
 FOR item IN SELECT DISTINCT type,zc_private.track_season(type,start_at) AS season FROM (SELECT t.type,t.start_at FROM public.track_tournament t
 JOIN new_levels n ON n.id=t.id_level JOIN old_levels o ON o.id=n.id
 WHERE n.publicly_visible IS DISTINCT FROM o.publicly_visible AND t.finalized_at IS NOT NULL) affected ORDER BY 1,2
 LOOP PERFORM zc_private.refresh_track_tournament_overall(item.type,item.season); END LOOP;
 RETURN NULL;
END $$;

SELECT zc_private.refresh_track_tournament_overall(type,season)
FROM (SELECT DISTINCT type,zc_private.track_season(type,start_at) AS season FROM public.track_tournament) seasons;
