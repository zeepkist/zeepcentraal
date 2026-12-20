INSERT INTO public.level(publicly_visible,date_created) VALUES(true,'2026-09-27'); INSERT INTO public.level_points VALUES(1,1000); INSERT INTO public.level_item(id_level,publicly_visible,deleted) VALUES(1,true,false);
INSERT INTO public.vote(id_level,value) SELECT id,1 FROM public.level CROSS JOIN generate_series(1,5);
