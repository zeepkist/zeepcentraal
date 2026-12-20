DROP TRIGGER discord_watch_wake ON zc_private.discord_watch;
DROP TRIGGER discord_feed_wake ON zc_private.discord_guild_feed;
DROP TRIGGER discord_activity_wake ON public.discord_activity_event;
DROP TRIGGER discord_order_activity ON public.discord_activity_event;
DROP FUNCTION zc_private.discord_wake();
DROP FUNCTION zc_private.discord_order_activity();
ALTER SEQUENCE public.discord_activity_event_id_seq CACHE 100;
