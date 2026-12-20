DO $$
DECLARE
  times bigint[] := ARRAY[35200,35800,36100,36400,36700,36900,37200,37500,38000,38400];
  apex integer[] := ARRAY[60,25,10,5,0,0,0,0,0,0];
  expert integer[] := ARRAY[0,30,25,20,12,8,5,0,0,0];
  result record;
BEGIN
  -- Moving one PB by 100 ms reveals its exact percentage in each formula.
  FOR i IN 1..10 LOOP
    times[i] := times[i]+100;
    SELECT * INTO result FROM zc_private.calculate_medal_thresholds(50000,times);
    ASSERT result.apex_ms=35500+apex[i] AND result.expert_ms=36261+expert[i];
    times[i] := times[i]-100;
  END LOOP;
  times[2] := times[2]+3;
  SELECT * INTO result FROM zc_private.calculate_medal_thresholds(40000,times);
  ASSERT result.apex_ms=35500 AND result.expert_ms=36261;
  SELECT * INTO result FROM zc_private.calculate_medal_thresholds(40000,times[1:9]);
  ASSERT result.apex_ms IS NULL AND result.expert_ms IS NULL;
  SELECT * INTO result FROM zc_private.calculate_medal_thresholds(40000,array_fill(35000::bigint,ARRAY[10]));
  ASSERT result.apex_ms IS NULL AND result.expert_ms IS NULL;

  PERFORM zc_private.refresh_level_medals(1);
  ASSERT (SELECT medal_calculation_version=3 AND validation_time_apex=36.152::double precision
    AND validation_time_expert=38.251::double precision FROM public.level_item WHERE id=1);
  PERFORM zc_private.refresh_level_medals(2);
  ASSERT (SELECT medal_due_at>now() AND validation_time_apex IS NULL FROM public.level_item WHERE id=2);
  UPDATE public.level_item SET medal_due_at=now()-interval '1 day' WHERE id=2;
  PERFORM zc_private.refresh_level_medals(2);
  ASSERT (SELECT medal_calculation_version=4 AND medal_due_at IS NULL
    AND validation_time_apex=35.160::double precision AND validation_time_expert=35.358::double precision
    FROM public.level_item WHERE id=2);
END $$;
