ALTER TABLE public.track_tournament_result ADD COLUMN date_created timestamptz DEFAULT now(), ADD COLUMN date_updated timestamptz;
GRANT SELECT ON public.track_tournament,public.track_tournament_result,public.level TO zeepcentraal_graphql;
-- Use old dates so the open week also tests a delayed rotation.
INSERT INTO public.track_tournament(id,type,id_level,start_at,end_at)
 SELECT 100+i,2,1,d,d+interval '1 day' FROM generate_series(0,30) i,
 LATERAL (SELECT '2020-01-01Z'::timestamptz+i*interval '1 day' AS d) dates
 UNION ALL SELECT 200+i,2,1,d,d+interval '1 day' FROM generate_series(0,28) i,
 LATERAL (SELECT '2020-02-01Z'::timestamptz+i*interval '1 day' AS d) dates
 UNION ALL SELECT 300+i,1,1,d,d+interval '1 month' FROM generate_series(0,11) i,
 LATERAL (SELECT '2020-01-01Z'::timestamptz+i*interval '1 month' AS d) dates
 UNION ALL SELECT 400+i,0,2,d,d+interval '7 days' FROM generate_series(0,13) i,
 LATERAL (SELECT '2018-10-01Z'::timestamptz+i*interval '7 days' AS d) dates;
INSERT INTO public.track_tournament_result(id_tournament,id_user,id_record,points)
 SELECT id,u,u,1000 FROM public.track_tournament CROSS JOIN generate_series(1,2) u WHERE id>=100 AND id<413;
UPDATE public.track_tournament SET finalized_at=end_at WHERE id>=100 AND id<413;
