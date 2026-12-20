DO $$
BEGIN
  PERFORM zc_private.refresh_level_medals(2);
  ASSERT (SELECT medal_calculation_version=4 AND validation_time_apex=35.160::double precision
    AND validation_time_expert=35.358::double precision FROM public.level_item WHERE id=2);
  ASSERT (SELECT apex_ms=36152 AND expert_ms=38251 FROM zc_private.calculate_medal_thresholds(
    40000,ARRAY[35200,35800,36100,36400,36700,36900,37200,37500,38000,38400]::bigint[]));
END $$;
