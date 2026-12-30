ALTER TABLE public.level_item
 ADD COLUMN validation_time_phantom double precision,
 ADD COLUMN medal_phantom_qualified_at timestamptz,
 ADD COLUMN medal_phantom_due_at timestamptz,
 ADD COLUMN medal_phantom_calculated_at timestamptz,
 ADD CONSTRAINT phantom_target CHECK (validation_time_phantom IS NULL OR
  (validation_time_apex IS NOT NULL AND validation_time_phantom>0 AND validation_time_phantom<validation_time_apex));
COMMENT ON COLUMN public.level_item.validation_time_phantom IS 'Phantom target in seconds; null until available.';
COMMENT ON COLUMN public.level_item.medal_phantom_qualified_at IS E'@omit\n@behavior -aggregate -groupBy -havingBy';
COMMENT ON COLUMN public.level_item.medal_phantom_due_at IS E'@omit\n@behavior -aggregate -groupBy -havingBy';
COMMENT ON COLUMN public.level_item.medal_phantom_calculated_at IS E'@omit\n@behavior -aggregate -groupBy -havingBy';
CREATE INDEX level_item_phantom_due ON public.level_item(medal_phantom_due_at,id_level) WHERE medal_phantom_due_at IS NOT NULL;
ALTER TABLE public.user_points ADD COLUMN medal_phantom integer NOT NULL DEFAULT 0;
ALTER TABLE public.personal_best_global DROP CONSTRAINT personal_best_global_medal_check,
 ADD CONSTRAINT personal_best_global_medal_check CHECK(medal BETWEEN 0 AND 6) NOT VALID;
COMMENT ON COLUMN public.personal_best_global.medal IS 'Highest medal: bronze=0, silver=1, gold=2, author=3, expert=4, apex=5, phantom=6; null means none.';

CREATE OR REPLACE FUNCTION zc_private.medal_tier(time_ms bigint,bronze_ms bigint,silver_ms bigint,gold_ms bigint,author_ms bigint,expert_ms bigint,apex_ms bigint,phantom_ms bigint)
RETURNS smallint LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path=pg_catalog AS $$
 SELECT CASE WHEN time_ms>0 THEN CASE
 WHEN time_ms<=phantom_ms THEN 6 WHEN time_ms<=apex_ms THEN 5 WHEN time_ms<=expert_ms THEN 4
 WHEN time_ms<=author_ms THEN 3 WHEN time_ms<=gold_ms THEN 2
 WHEN time_ms<=silver_ms THEN 1 WHEN time_ms<=bronze_ms THEN 0 END END::smallint
$$;
REVOKE ALL ON FUNCTION zc_private.medal_tier(bigint,bigint,bigint,bigint,bigint,bigint,bigint,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION zc_private.medal_tier(bigint,bigint,bigint,bigint,bigint,bigint,bigint,bigint) TO zeepcentraal_graphql;

CREATE OR REPLACE FUNCTION public.record_medal(record public.record) RETURNS smallint
LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
 SELECT zc_private.medal_tier(zc_private.medal_milliseconds(record.time),
  zc_private.medal_milliseconds(i.validation_time_bronze),zc_private.medal_milliseconds(i.validation_time_silver),
  zc_private.medal_milliseconds(i.validation_time_gold),zc_private.medal_milliseconds(i.validation_time_author),
  zc_private.medal_milliseconds(i.validation_time_expert),zc_private.medal_milliseconds(i.validation_time_apex),
    zc_private.medal_milliseconds(i.validation_time_phantom))
 FROM public.level_item i WHERE i.id_level=record.id_level AND NOT i.deleted AND i.publicly_visible
 AND record.record_eligible AND EXISTS(SELECT 1 FROM public."user" u WHERE u.id=record.id_user AND NOT u.banned)
 ORDER BY i.updated_at DESC,i.id DESC LIMIT 1
$$;
CREATE OR REPLACE FUNCTION public.zsl_level_result_medal(result public.zsl_level_result) RETURNS smallint
LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
 SELECT zc_private.medal_tier(zc_private.medal_milliseconds(result.time),
  zc_private.medal_milliseconds(item.validation_time_bronze),
  zc_private.medal_milliseconds(item.validation_time_silver),
  zc_private.medal_milliseconds(item.validation_time_gold),
  zc_private.medal_milliseconds(item.validation_time_author),
  zc_private.medal_milliseconds(item.validation_time_expert),
  zc_private.medal_milliseconds(item.validation_time_apex),
    zc_private.medal_milliseconds(item.validation_time_phantom))
 FROM public.zsl_level level
 JOIN public.level_item item ON item.id_level=level.id_level
 WHERE level.id=result.id_level AND NOT item.deleted AND item.publicly_visible
 AND EXISTS(SELECT 1 FROM public."user" player WHERE player.id=result.id_user AND NOT player.banned)
 AND (result.id_record IS NULL OR EXISTS(
  SELECT 1 FROM public.record record WHERE record.id=result.id_record AND record.record_eligible
 ))
 ORDER BY item.updated_at DESC,item.id DESC LIMIT 1
$$;
CREATE OR REPLACE FUNCTION zc_private.tg_level_item_medal_inputs() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF NEW.id_level IS DISTINCT FROM OLD.id_level THEN
  NEW.validation_time_expert:=NULL; NEW.validation_time_apex:=NULL;
  NEW.validation_time_phantom:=NULL; NEW.medal_phantom_qualified_at:=NULL;
  NEW.medal_phantom_due_at:=NULL; NEW.medal_phantom_calculated_at:=NULL;
  NEW.medal_qualified_at:=NULL; NEW.medal_due_at:=NULL;
  NEW.medal_calculated_at:=NULL; NEW.medal_calculation_version:=NULL;
  NEW.medal_eligible_pb_count:=0; NEW.medal_evaluated_at:=clock_timestamp();
 ELSIF NEW.validation_time_author IS DISTINCT FROM OLD.validation_time_author THEN
  NEW.validation_time_expert:=NULL; NEW.validation_time_apex:=NULL;
  NEW.validation_time_phantom:=NULL; NEW.medal_phantom_qualified_at:=NULL;
  NEW.medal_phantom_due_at:=NULL; NEW.medal_phantom_calculated_at:=NULL;
  IF OLD.medal_calculated_at IS NOT NULL THEN NEW.medal_due_at:=clock_timestamp(); END IF;
  NEW.medal_calculated_at:=NULL; NEW.medal_calculation_version:=NULL;
  NEW.medal_eligible_pb_count:=0;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION zc_private.refresh_level_medals(level_id integer) RETURNS boolean
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE item public.level_item; previous public.level_item; population record; calculated record; same_author boolean;
BEGIN
 IF NOT pg_try_advisory_xact_lock(1869000001,level_id) THEN RETURN false; END IF;
 SELECT i.* INTO item FROM public.level_item i JOIN public.level l ON l.id=i.id_level
 WHERE i.id_level=level_id AND NOT i.deleted AND i.publicly_visible AND l.publicly_visible AND l.xx_hash IS NOT NULL AND l.xx_hash<>''
 ORDER BY i.updated_at DESC,i.id DESC LIMIT 1 FOR UPDATE OF i;
 IF NOT FOUND THEN
  UPDATE public.level_item SET medal_evaluated_at=clock_timestamp() WHERE id_level=level_id AND (medal_due_at IS NOT NULL OR medal_phantom_due_at IS NOT NULL);
  RETURN true;
 END IF;
 SELECT i.* INTO previous FROM public.level_item i WHERE i.id_level=level_id
 AND (i.medal_qualified_at IS NOT NULL OR i.medal_calculated_at IS NOT NULL OR i.validation_time_expert IS NOT NULL)
 ORDER BY (i.id=item.id) DESC,i.medal_calculated_at DESC NULLS LAST,i.medal_qualified_at DESC NULLS LAST,i.id DESC LIMIT 1 FOR UPDATE;
 IF FOUND AND previous.id<>item.id THEN
  same_author:=zc_private.medal_milliseconds(previous.validation_time_author) IS NOT DISTINCT FROM zc_private.medal_milliseconds(item.validation_time_author);
  item.validation_time_expert:=CASE WHEN same_author THEN previous.validation_time_expert END;
  item.validation_time_phantom:=CASE WHEN same_author THEN previous.validation_time_phantom END;
  item.medal_phantom_qualified_at:=CASE WHEN same_author THEN previous.medal_phantom_qualified_at END;
  item.medal_phantom_due_at:=CASE WHEN same_author THEN previous.medal_phantom_due_at END;
  item.medal_phantom_calculated_at:=CASE WHEN same_author THEN previous.medal_phantom_calculated_at END;
  item.validation_time_apex:=CASE WHEN same_author THEN previous.validation_time_apex END;
  item.medal_qualified_at:=previous.medal_qualified_at;
  item.medal_due_at:=CASE WHEN NOT same_author AND previous.medal_calculated_at IS NOT NULL THEN clock_timestamp() ELSE previous.medal_due_at END;
  item.medal_calculated_at:=CASE WHEN same_author THEN previous.medal_calculated_at END;
  item.medal_calculation_version:=CASE WHEN same_author THEN previous.medal_calculation_version END;
  item.medal_eligible_pb_count:=CASE WHEN same_author THEN previous.medal_eligible_pb_count ELSE 0 END;
  UPDATE public.level_item SET validation_time_expert=NULL,validation_time_apex=NULL,
   validation_time_phantom=NULL,medal_phantom_qualified_at=NULL,medal_phantom_due_at=NULL,medal_phantom_calculated_at=NULL,
   medal_qualified_at=NULL,medal_due_at=NULL,medal_calculated_at=NULL,medal_calculation_version=NULL,medal_eligible_pb_count=0
  WHERE id_level=level_id AND id<>item.id AND (medal_qualified_at IS NOT NULL OR medal_calculated_at IS NOT NULL OR validation_time_expert IS NOT NULL);
 END IF;
 IF item.validation_time_expert IS NULL THEN
  SELECT * INTO population FROM zc_private.level_medal_reference(level_id,zc_private.medal_milliseconds(item.validation_time_author));
  item.medal_eligible_pb_count:=population.eligible_count;
  IF item.medal_qualified_at IS NULL AND population.eligible_count>=10 THEN
   item.medal_qualified_at:=clock_timestamp(); item.medal_due_at:=clock_timestamp()+interval '7 days';
  END IF;
  IF item.medal_due_at<=clock_timestamp() AND population.eligible_count>=10 THEN
   SELECT * INTO calculated FROM zc_private.calculate_medal_thresholds(zc_private.medal_milliseconds(item.validation_time_author),population.times);
   IF calculated.expert_ms IS NOT NULL THEN
    item.validation_time_expert:=calculated.expert_ms::double precision/1000;
    item.validation_time_apex:=calculated.apex_ms::double precision/1000;
    item.medal_calculated_at:=clock_timestamp(); item.medal_calculation_version:=4; item.medal_due_at:=NULL;
   END IF;
  END IF;
 END IF;
 -- Apex may have been generated in this transaction. Never move a frozen WR.
 IF item.validation_time_apex IS NOT NULL AND item.validation_time_phantom IS NULL THEN
  SELECT * INTO population FROM zc_private.level_medal_reference(
   level_id,zc_private.medal_milliseconds(item.validation_time_apex));
  IF population.eligible_count>=10 THEN
   IF item.medal_phantom_qualified_at IS NULL THEN
    item.medal_phantom_qualified_at:=clock_timestamp();
    item.medal_phantom_due_at:=item.medal_phantom_qualified_at+interval '7 days';
   ELSIF item.medal_phantom_due_at<=clock_timestamp() THEN
    item.validation_time_phantom:=population.times[1]::double precision/1000;
    item.medal_phantom_calculated_at:=clock_timestamp();
    item.medal_phantom_due_at:=NULL;
   END IF;
  END IF;
 END IF;
 IF item.medal_due_at IS NOT NULL OR item.medal_phantom_due_at IS NOT NULL THEN item.medal_evaluated_at:=clock_timestamp(); END IF;
 UPDATE public.level_item i SET validation_time_expert=item.validation_time_expert,validation_time_apex=item.validation_time_apex,
  validation_time_phantom=item.validation_time_phantom,medal_phantom_qualified_at=item.medal_phantom_qualified_at,
  medal_phantom_due_at=item.medal_phantom_due_at,medal_phantom_calculated_at=item.medal_phantom_calculated_at,
  medal_qualified_at=item.medal_qualified_at,medal_due_at=item.medal_due_at,medal_calculated_at=item.medal_calculated_at,
  medal_calculation_version=item.medal_calculation_version,medal_eligible_pb_count=item.medal_eligible_pb_count,medal_evaluated_at=item.medal_evaluated_at
 WHERE i.id=item.id AND ROW(i.validation_time_phantom,i.medal_phantom_qualified_at,i.medal_phantom_due_at,i.medal_phantom_calculated_at,
  i.validation_time_expert,i.validation_time_apex,i.medal_qualified_at,i.medal_due_at,i.medal_calculated_at,i.medal_calculation_version,i.medal_eligible_pb_count,i.medal_evaluated_at)
 IS DISTINCT FROM ROW(item.validation_time_phantom,item.medal_phantom_qualified_at,item.medal_phantom_due_at,item.medal_phantom_calculated_at,
  item.validation_time_expert,item.validation_time_apex,item.medal_qualified_at,item.medal_due_at,item.medal_calculated_at,item.medal_calculation_version,item.medal_eligible_pb_count,item.medal_evaluated_at);
 UPDATE public.personal_best_global pb SET medal=classification.medal FROM (
  SELECT r.id,CASE WHEN p.record_eligible AND r.record_eligible AND NOT u.banned THEN
   zc_private.medal_tier(zc_private.medal_milliseconds(r.time),zc_private.medal_milliseconds(item.validation_time_bronze),
    zc_private.medal_milliseconds(item.validation_time_silver),zc_private.medal_milliseconds(item.validation_time_gold),
    zc_private.medal_milliseconds(item.validation_time_author),zc_private.medal_milliseconds(item.validation_time_expert),zc_private.medal_milliseconds(item.validation_time_apex),
    zc_private.medal_milliseconds(item.validation_time_phantom)) END AS medal
  FROM public.record r JOIN public.personal_best_global p ON p.id_record=r.id AND p.id_level=level_id
  JOIN public."user" u ON u.id=r.id_user
 ) classification WHERE pb.id_level=level_id AND pb.id_record=classification.id AND pb.medal IS DISTINCT FROM classification.medal;
 RETURN true;
END $$;

DROP FUNCTION zc_private.user_medal_counts(integer[]),public.medal_counts(integer,bigint,bigint);
CREATE OR REPLACE FUNCTION zc_private.user_medal_counts(users integer[])
RETURNS TABLE(id_user integer,phantom integer,apex integer,expert integer,author integer,gold integer,silver integer,bronze integer,"none" integer)
LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
 SELECT target.id,count(*) FILTER(WHERE pb.medal=6)::integer,count(*) FILTER(WHERE pb.medal=5)::integer,count(*) FILTER(WHERE pb.medal=4)::integer,
 count(*) FILTER(WHERE pb.medal=3)::integer,count(*) FILTER(WHERE pb.medal=2)::integer,
 count(*) FILTER(WHERE pb.medal=1)::integer,count(*) FILTER(WHERE pb.medal=0)::integer,
 count(pb.id) FILTER(WHERE pb.medal IS NULL)::integer
 FROM (SELECT DISTINCT unnest(users) AS id) target JOIN public."user" u ON u.id=target.id
 LEFT JOIN public.personal_best_global pb ON pb.id_user=target.id AND pb.record_eligible AND NOT u.banned
 AND EXISTS(SELECT 1 FROM public.level l WHERE l.id=pb.id_level AND l.publicly_visible)
 AND EXISTS(SELECT 1 FROM public.level_item i WHERE i.id_level=pb.id_level AND NOT i.deleted AND i.publicly_visible)
 GROUP BY target.id
$$;
CREATE OR REPLACE FUNCTION public.medal_counts(user_id integer DEFAULT NULL,steam_id bigint DEFAULT NULL,discord_id bigint DEFAULT NULL)
RETURNS TABLE(phantom bigint,apex bigint,expert bigint,author bigint,gold bigint,silver bigint,bronze bigint,"none" bigint)
LANGUAGE plpgsql STABLE SET search_path=pg_catalog AS $$
BEGIN
 IF num_nonnulls(user_id,steam_id,discord_id)>1 THEN
  RAISE EXCEPTION 'Provide at most one user identifier' USING ERRCODE='22023';
 END IF;
 RETURN QUERY SELECT coalesce(sum(p.medal_phantom),0)::bigint, coalesce(sum(p.medal_apex),0)::bigint,coalesce(sum(p.medal_expert),0)::bigint,
 coalesce(sum(p.medal_author),0)::bigint,coalesce(sum(p.medal_gold),0)::bigint,
 coalesce(sum(p.medal_silver),0)::bigint,coalesce(sum(p.medal_bronze),0)::bigint,coalesce(sum(p.medal_none),0)::bigint
 FROM public.user_points p JOIN public."user" u ON u.id=p.id_user AND NOT u.banned
 WHERE ($1 IS NULL OR u.id=$1) AND ($2 IS NULL OR u.steam_id=$2)
 AND ($3 IS NULL OR u.discord_id=$3);
END $$;
CREATE OR REPLACE FUNCTION zc_private.refresh_dirty_user_medal_counts(users integer[]) RETURNS void
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE dirty_users integer[]; revisions bigint[];
BEGIN
 SELECT array_agg(id_user ORDER BY id_user),array_agg(revision ORDER BY id_user)
 INTO dirty_users,revisions FROM zc_private.user_medal_count_dirty WHERE id_user=ANY(users);
 IF dirty_users IS NULL THEN RETURN; END IF;

 INSERT INTO public.user_points(id_user,medal_phantom,medal_apex,medal_expert,medal_author,medal_gold,medal_silver,medal_bronze,medal_none,date_updated)
 SELECT id_user,phantom,apex,expert,author,gold,silver,bronze,"none",clock_timestamp()
 FROM zc_private.user_medal_counts(dirty_users)
 ON CONFLICT(id_user) DO UPDATE SET medal_phantom=excluded.medal_phantom,medal_apex=excluded.medal_apex,medal_expert=excluded.medal_expert,
  medal_author=excluded.medal_author,medal_gold=excluded.medal_gold,medal_silver=excluded.medal_silver,
  medal_bronze=excluded.medal_bronze,medal_none=excluded.medal_none,date_updated=excluded.date_updated
 WHERE ROW(user_points.medal_phantom,user_points.medal_apex,user_points.medal_expert,user_points.medal_author,user_points.medal_gold,
           user_points.medal_silver,user_points.medal_bronze,user_points.medal_none)
 IS DISTINCT FROM ROW(excluded.medal_phantom,excluded.medal_apex,excluded.medal_expert,excluded.medal_author,excluded.medal_gold,
                      excluded.medal_silver,excluded.medal_bronze,excluded.medal_none);

 DELETE FROM zc_private.user_medal_count_dirty marker
 USING unnest(dirty_users,revisions) counted(id_user,revision)
 WHERE marker.id_user=counted.id_user AND marker.revision=counted.revision;
END $$;
REVOKE ALL ON FUNCTION zc_private.user_medal_counts(integer[]),public.medal_counts(integer,bigint,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.medal_counts(integer,bigint,bigint) TO zeepcentraal_graphql;

-- Seed one deadline even for levels without future PB changes.
WITH current_items AS (
 SELECT DISTINCT ON (i.id_level) i.id,i.id_level,i.validation_time_apex
 FROM public.level_item i JOIN public.level l ON l.id=i.id_level
 WHERE NOT i.deleted AND i.publicly_visible AND l.publicly_visible AND l.xx_hash<>''
 ORDER BY i.id_level,i.updated_at DESC,i.id DESC
)
UPDATE public.level_item item
SET medal_phantom_qualified_at=statement_timestamp(),medal_phantom_due_at=statement_timestamp()+interval '7 days'
FROM current_items c
WHERE item.id=c.id AND c.validation_time_apex IS NOT NULL
 AND (SELECT eligible_count FROM zc_private.level_medal_reference(
  c.id_level,zc_private.medal_milliseconds(c.validation_time_apex)))>=10;
