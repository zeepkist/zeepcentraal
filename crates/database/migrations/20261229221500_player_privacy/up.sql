ALTER TABLE public."user" ENABLE ROW LEVEL SECURITY;
CREATE POLICY visible_players ON public."user" FOR SELECT TO zeepcentraal_graphql USING (NOT banned);
ALTER TABLE public."user" ADD COLUMN deleted boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public."user".deleted IS E'@omit\n@behavior -aggregate -groupBy -havingBy';
COMMENT ON COLUMN public."user".banned IS E'@omit\n@behavior -aggregate -groupBy -havingBy';

CREATE TABLE zc_private.privacy_action (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 id_user integer NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
 actor bigint NOT NULL,
 action text NOT NULL CHECK (action IN ('erase','suppress','release')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX privacy_action_user ON zc_private.privacy_action(id_user, id DESC);
CREATE TABLE zc_private.privacy_ghost (
 id_record integer PRIMARY KEY REFERENCES public.record(id) ON DELETE CASCADE,
 original_key text NOT NULL,
 replacement_key text,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','cleanup','failed')),
 attempts integer NOT NULL DEFAULT 0,
 available_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX privacy_ghost_ready ON zc_private.privacy_ghost(available_at) WHERE status IN ('pending','cleanup');
REVOKE ALL ON zc_private.privacy_action, zc_private.privacy_ghost FROM PUBLIC, zeepcentraal_graphql;

-- Only explicit restoration events may replace an erased display label.
CREATE FUNCTION zc_private.guard_player_name() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.deleted OR (OLD.steam_name = 'Player #' || OLD.id AND
     current_setting('zc.restore_player', true) IS DISTINCT FROM OLD.id::text) THEN
    NEW.steam_name := 'Player #' || OLD.id;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_player_name BEFORE UPDATE OF steam_name,deleted ON public."user"
FOR EACH ROW EXECUTE FUNCTION zc_private.guard_player_name();

CREATE FUNCTION zc_private.restore_player_name(player bigint, persona text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE target integer;
BEGIN
 IF nullif(btrim(persona),'') IS NULL THEN RETURN; END IF;
 SELECT id INTO target FROM public."user" WHERE steam_id=player AND NOT deleted
   AND steam_name = 'Player #' || id FOR UPDATE;
 IF FOUND THEN
   PERFORM set_config('zc.restore_player', target::text, true);
   UPDATE public."user" SET steam_name=left(persona,255), date_updated=clock_timestamp() WHERE id=target;
   PERFORM set_config('zc.restore_player','',true);
 END IF;
END $$;
REVOKE ALL ON FUNCTION zc_private.restore_player_name(bigint,text) FROM PUBLIC;

CREATE FUNCTION zc_private.player_privacy(target bigint, admin_id bigint, operation text, verified_discord bigint)
RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE player public."user"%ROWTYPE;
BEGIN
 IF NOT EXISTS (SELECT FROM public."user" WHERE steam_id=admin_id AND role='admin' AND NOT banned)
    THEN RAISE EXCEPTION 'Administrator required'; END IF;
 SELECT * INTO player FROM public."user" WHERE steam_id=target FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('error','Player not found'); END IF;
 IF operation NOT IN ('lookup','erase','suppress','release') OR operation IS NULL THEN
    RAISE EXCEPTION 'Invalid privacy action';
 END IF;
 IF operation = 'erase' THEN
    IF verified_discord IS NOT NULL AND (verified_discord <= 0 OR EXISTS (
        SELECT FROM public."user" WHERE discord_id=verified_discord AND id<>player.id
    ) OR (player.discord_id>0 AND player.discord_id<>verified_discord)) THEN
        RETURN jsonb_build_object('error','Discord ID does not match');
    END IF;
    IF player.discord_id>0 THEN verified_discord := player.discord_id; END IF;
    DELETE FROM public.auth WHERE id_user=player.id;
    DELETE FROM zc_private.discord_link_code WHERE id_user=player.id;
    DELETE FROM zc_private.discord_oauth_link_state WHERE id_user=player.id;
    DELETE FROM zc_private.discord_user_preference WHERE discord_id=verified_discord;
    DELETE FROM zc_private.discord_watch WHERE discord_id=verified_discord;
    UPDATE zc_private.donations SET discord_userid=NULL WHERE discord_userid=verified_discord;
 END IF;
 IF operation <> 'lookup' THEN
    INSERT INTO zc_private.privacy_action(id_user,actor,action) VALUES(player.id,admin_id,operation);
    UPDATE public."user" SET
        deleted=CASE operation WHEN 'release' THEN false WHEN 'suppress' THEN true ELSE deleted END,
        steam_name='Player #' || id,
        discord_id=CASE WHEN operation='erase' THEN -1 ELSE discord_id END,
        date_updated=clock_timestamp()
      WHERE id=player.id RETURNING * INTO player;
 END IF;
 IF operation IN ('suppress','erase') THEN
    INSERT INTO zc_private.privacy_ghost AS g(id_record,original_key)
    SELECT r.id,m.ghost_url FROM public.record r JOIN public.record_media m ON m.id_record=r.id
      WHERE r.id_user=player.id AND nullif(m.ghost_url,'') IS NOT NULL
    ON CONFLICT (id_record) DO UPDATE SET attempts=0,available_at=clock_timestamp(),
      status=CASE WHEN g.replacement_key IS NULL THEN 'pending' ELSE 'cleanup' END
      WHERE g.status='failed';
 END IF;
 RETURN jsonb_build_object(
    'id',player.id,'steamId',player.steam_id::text,'name',player.steam_name,'suppressed',player.deleted,
    'linked',coalesce(player.discord_id>0,false),
    'ghosts',count(*),'pending',count(*) FILTER(WHERE g.status IN ('pending','cleanup')),
    'failed',count(*) FILTER(WHERE g.status='failed'))
 FROM public.record r JOIN public.record_media m ON m.id_record=r.id
 LEFT JOIN zc_private.privacy_ghost g ON g.id_record=r.id
 WHERE r.id_user=player.id AND nullif(m.ghost_url,'') IS NOT NULL;
END $$;
REVOKE ALL ON FUNCTION zc_private.player_privacy(bigint,bigint,text,bigint) FROM PUBLIC;
