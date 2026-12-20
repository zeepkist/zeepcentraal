INSERT INTO public.level(publicly_visible,date_created)
                 SELECT true,'2026-10-31' FROM generate_series(1,2005);
                 -- Keep five positive votes and six balanced votes (2001).
                 -- Exclude four positive votes (2003), sum -1 (2004), and no votes (2005).
                 INSERT INTO public.vote(id_level,value)
                 SELECT id, CASE WHEN id IN (2001,2004) AND voter <= 3 THEN -1 ELSE 1 END
                 FROM public.level
                 CROSS JOIN generate_series(1,6) AS voter
                 WHERE id <> 2005 AND voter <= CASE id WHEN 2001 THEN 6 WHEN 2003 THEN 4 ELSE 5 END;
                 INSERT INTO public.level_points
                 SELECT id,CASE WHEN id=2002 THEN 1000000 ELSE id END FROM public.level;
                 INSERT INTO public.level_item(id_level,publicly_visible,deleted)
                 SELECT id,true,false FROM public.level
