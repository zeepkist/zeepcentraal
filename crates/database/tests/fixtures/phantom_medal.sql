-- Run inside the disposable competitive_medals fixture transaction.
DO $$
BEGIN
 ASSERT (SELECT medal_phantom_due_at-medal_phantom_qualified_at=interval '7 days'
  AND validation_time_phantom IS NULL FROM public.level_item WHERE id=1);
 ASSERT (SELECT medal_phantom_due_at IS NULL FROM public.level_item WHERE id=2);
 UPDATE public.level_item SET validation_time_apex=36, validation_time_expert=38 WHERE id=2;
 INSERT INTO public.record(id,id_user,id_level,time) VALUES (110,10,2,36);
 INSERT INTO public.personal_best_global(id,id_user,id_level,id_record) VALUES (110,10,2,110);
 PERFORM zc_private.refresh_level_medals(2);
 ASSERT (SELECT medal_phantom_due_at IS NULL FROM public.level_item WHERE id=2), 'Apex ties do not qualify';
 UPDATE public.record SET time=35.999 WHERE id=110;
 PERFORM zc_private.refresh_level_medals(2);
 ASSERT (SELECT medal_phantom_due_at-medal_phantom_qualified_at=interval '7 days' FROM public.level_item WHERE id=2);

 UPDATE public.record SET time=35.111 WHERE id IN (1,2);
 PERFORM zc_private.refresh_level_medals(1);
 ASSERT (SELECT validation_time_phantom IS NULL FROM public.level_item WHERE id=1);
 UPDATE public.level_item SET medal_phantom_due_at=now() WHERE id=1;
 UPDATE public."user" SET banned=true WHERE id=10;
 PERFORM zc_private.refresh_level_medals(1);
 ASSERT (SELECT validation_time_phantom IS NULL AND medal_phantom_due_at=now() FROM public.level_item WHERE id=1);
 UPDATE public."user" SET banned=false WHERE id=10;
 UPDATE public.record SET record_eligible=false WHERE id=10;
 PERFORM zc_private.refresh_level_medals(1);
 ASSERT (SELECT validation_time_phantom IS NULL FROM public.level_item WHERE id=1);
 UPDATE public.record SET record_eligible=true WHERE id=10;
 PERFORM zc_private.refresh_level_medals(1);
 ASSERT (SELECT validation_time_phantom=35.111 AND medal_phantom_due_at IS NULL FROM public.level_item WHERE id=1);
 ASSERT (SELECT count(*)=2 FROM public.personal_best_global WHERE medal=6);
 ASSERT (SELECT public.record_medal(r)=6 FROM public.record r WHERE id=1);
 ASSERT (SELECT public.record_history_entry_medal(h)=6 FROM public.record_history_entry h WHERE id=1);
 INSERT INTO public.zsl_level(id,id_level) VALUES(1,1);
 INSERT INTO public.zsl_level_result(id_level,id_user,id_record,time) VALUES(1,1,1,35.111);
 ASSERT (SELECT public.zsl_level_result_medal(r)=6 FROM public.zsl_level_result r);
 PERFORM zc_private.refresh_dirty_user_medal_counts(ARRAY[1,2,3]);
 ASSERT (SELECT phantom=1 AND apex=1 FROM public.medal_counts(1));
 UPDATE public.record SET time=34 WHERE id=3;
 PERFORM zc_private.refresh_level_medals(1);
 ASSERT (SELECT validation_time_phantom=35.111 FROM public.level_item WHERE id=1);
 ASSERT (SELECT count(*)=3 FROM public.personal_best_global WHERE medal=6);
 INSERT INTO public.level_item(id,id_level,validation_time_author,updated_at) VALUES (4,1,40,now()+interval '1 day');
 PERFORM zc_private.refresh_level_medals(1);
 ASSERT (SELECT validation_time_phantom=35.111 FROM public.level_item WHERE id=4);
 ASSERT (SELECT validation_time_phantom IS NULL FROM public.level_item WHERE id=1);
 UPDATE public.level_item SET validation_time_author=41 WHERE id=4;
 ASSERT (SELECT validation_time_phantom IS NULL AND medal_phantom_qualified_at IS NULL FROM public.level_item WHERE id=4);
END $$;

