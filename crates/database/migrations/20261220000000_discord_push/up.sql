-- Allocate IDs in commit order. RESTART invalidates cached ranges in existing sessions.
LOCK TABLE public.discord_activity_event IN ACCESS EXCLUSIVE MODE;
DO $$
DECLARE next_id bigint;
BEGIN
 SELECT CASE WHEN is_called THEN last_value + 1 ELSE last_value END INTO next_id
 FROM public.discord_activity_event_id_seq;
 EXECUTE format('ALTER SEQUENCE public.discord_activity_event_id_seq CACHE 1 RESTART WITH %s', next_id);
END $$;

CREATE FUNCTION zc_private.discord_order_activity() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(182903, 1);
 RETURN NULL;
END $$;
CREATE TRIGGER discord_order_activity BEFORE INSERT ON public.discord_activity_event
 FOR EACH STATEMENT EXECUTE FUNCTION zc_private.discord_order_activity();

CREATE FUNCTION zc_private.discord_wake() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='UPDATE' AND TG_TABLE_NAME='discord_watch' THEN
   IF NEW.paused IS NOT DISTINCT FROM OLD.paused AND NEW.target_id IS NOT DISTINCT FROM OLD.target_id THEN
     RETURN NULL;
   END IF;
 END IF;
 PERFORM pg_notify('zc_discord', TG_ARGV[0]);
 RETURN NULL;
END $$;
CREATE TRIGGER discord_activity_wake AFTER INSERT ON public.discord_activity_event
 FOR EACH STATEMENT EXECUTE FUNCTION zc_private.discord_wake('activity');
CREATE TRIGGER discord_feed_wake AFTER INSERT OR DELETE OR UPDATE OF channel_id, enabled ON zc_private.discord_guild_feed
 FOR EACH ROW EXECUTE FUNCTION zc_private.discord_wake('config');
CREATE TRIGGER discord_watch_wake AFTER INSERT OR DELETE OR UPDATE OF paused, target_id ON zc_private.discord_watch
 FOR EACH ROW EXECUTE FUNCTION zc_private.discord_wake('config');
