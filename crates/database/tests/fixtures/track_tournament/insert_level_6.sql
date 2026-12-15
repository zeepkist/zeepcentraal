INSERT INTO public.level(publicly_visible,date_created)
                 SELECT true,'2026-10-31' FROM generate_series(1,2004);
                 -- Keep 2001 (-3) and unrated levels. Exclude 2003 (-4) and 2004 (-5).
                 INSERT INTO public.vote(id_level,value)
                 SELECT id,-1 FROM (VALUES (2001,4),(2003,4),(2004,5)) AS votes(id,n)
                 CROSS JOIN LATERAL generate_series(1,n);
                 INSERT INTO public.vote(id_level,value) VALUES (2001,1);
                 INSERT INTO public.level_points
                 SELECT id,CASE WHEN id=2002 THEN 1000000 ELSE id END FROM public.level;
                 INSERT INTO public.level_item(id_level,publicly_visible,deleted)
                 SELECT id,true,false FROM public.level
