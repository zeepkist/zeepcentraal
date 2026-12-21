SET LOCAL TIME ZONE 'America/Los_Angeles';
DO $$
BEGIN
 IF EXISTS (
  SELECT 1 FROM (VALUES (2,'2020-01-01Z'::timestamptz,31),(2,'2020-02-01Z',29),(1,'2020-01-01Z',12),(0,'2018-10-01Z',13)) expected(kind,starts,n)
  LEFT JOIN public.track_tournament_overall_period p ON p.type=kind AND p.period_start=starts
  WHERE p.eligible_event_count IS DISTINCT FROM n
 ) THEN RAISE EXCEPTION 'wrong calendar counts'; END IF;
 IF EXISTS (
  WITH raw AS (
   SELECT t.type,date_trunc(CASE t.type WHEN 0 THEN 'quarter' WHEN 1 THEN 'year' ELSE 'month' END,t.start_at,'UTC') AS period_start,
    r.id_user,sum(r.points) AS points,count(DISTINCT t.id) AS played
   FROM public.track_tournament t JOIN public.track_tournament_result r ON t.id=r.id_tournament
   WHERE t.finalized_at IS NOT NULL GROUP BY 1,2,3
  ), ranked AS (SELECT *, rank() OVER(PARTITION BY type,period_start ORDER BY points DESC) AS position FROM raw)
  SELECT 1 FROM ranked FULL JOIN public.track_tournament_overall_standing USING(type,period_start,id_user)
  WHERE (points,played,position) IS DISTINCT FROM (total_points,events_played,rank)
 ) THEN RAISE EXCEPTION 'season backfill mismatch'; END IF;
END $$;

CREATE TEMP VIEW scores AS SELECT s.* FROM public.track_tournament_overall_period p
 CROSS JOIN LATERAL public.track_tournament_overall_period_live_standings(p) s
 WHERE p.type=0 AND p.period_start='2018-10-01Z';
INSERT INTO public.track_tournament_result(id_tournament,id_user,id_record,points) VALUES (413,1,1,1000),(413,2,2,960);
DO $$ BEGIN
 IF (SELECT total_points FROM scores WHERE id_user=1) IS DISTINCT FROM 14000 THEN RAISE EXCEPTION 'missing live points'; END IF;
END $$;
UPDATE public.track_tournament_result SET points=1960-points WHERE id_tournament=413;
CREATE TEMP TABLE before_rotation AS SELECT * FROM scores;
DO $$ BEGIN
 IF NOT EXISTS (SELECT FROM scores WHERE id_user=1 AND rank=2 AND total_points=13960 AND events_played=14)
 OR NOT EXISTS (SELECT FROM scores WHERE id_user=2 AND rank=1 AND total_points=14000)
 THEN RAISE EXCEPTION 'live ranks incorrect'; END IF;
END $$;
UPDATE public.track_tournament SET finalized_at=end_at WHERE id=413;
DO $$ BEGIN
 IF EXISTS ((TABLE scores EXCEPT TABLE before_rotation) UNION ALL (TABLE before_rotation EXCEPT TABLE scores))
 THEN RAISE EXCEPTION 'rotation changed scores'; END IF;
END $$;
UPDATE public.level SET publicly_visible=false WHERE id=2;
DO $$ BEGIN
 IF EXISTS(TABLE scores) THEN RAISE EXCEPTION 'hidden events contributed'; END IF;
END $$;
UPDATE public.level SET publicly_visible=true WHERE id=2;
DROP VIEW scores;
SET LOCAL ROLE zeepcentraal_graphql;
SELECT s.* FROM public.track_tournament_overall_period p CROSS JOIN LATERAL public.track_tournament_overall_period_live_standings(p) s;
RESET ROLE;
