INSERT INTO public.level_points VALUES(1,1000); INSERT INTO public.level_item(id_level,publicly_visible,deleted) VALUES(1,true,false); INSERT INTO public."user"(id,banned) VALUES(1,false),(2,false),(3,true),(4,false);
INSERT INTO public.vote(id_level,value) SELECT id,1 FROM public.level CROSS JOIN generate_series(1,5);
