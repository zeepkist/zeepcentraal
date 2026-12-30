-- Run with psql against an empty disposable database.
\set ON_ERROR_STOP on
BEGIN;
CREATE ROLE zeepcentraal_graphql;
CREATE SCHEMA zc_private;
CREATE TABLE public."user"(id int PRIMARY KEY,steam_id bigint UNIQUE,steam_name varchar(255),discord_id bigint,banned boolean DEFAULT false,role text DEFAULT 'user',date_updated timestamptz);
CREATE TABLE public.record(id int PRIMARY KEY,id_user int);
CREATE TABLE public.record_media(id_record int PRIMARY KEY,ghost_url text,date_updated timestamptz);
CREATE TABLE public.auth(id_user int);
CREATE TABLE zc_private.discord_link_code(id_user int);
CREATE TABLE zc_private.discord_oauth_link_state(id_user int);
CREATE TABLE zc_private.discord_user_preference(discord_id bigint);
CREATE TABLE zc_private.discord_watch(discord_id bigint);
CREATE TABLE zc_private.donations(discord_userid bigint);
INSERT INTO public."user"(id,steam_id,steam_name,discord_id,role) VALUES(1,10,'Admin',-1,'admin'),(2,20,'Player',22,'user'),(3,30,'Other',33,'user');
INSERT INTO public.record VALUES(4,2),(5,3);
INSERT INTO public.record_media VALUES(4,'a',now()),(5,'b',now());
INSERT INTO public.auth VALUES(2),(3);
INSERT INTO zc_private.discord_watch VALUES(22),(33);
INSERT INTO zc_private.discord_user_preference VALUES(22);
INSERT INTO zc_private.donations VALUES(22),(33);
\ir ../../migrations/20261229221500_player_privacy/up.sql
DO $$
DECLARE result jsonb;
BEGIN
 BEGIN
   PERFORM zc_private.player_privacy(20,30,'erase',NULL);
   ASSERT false;
 EXCEPTION WHEN raise_exception THEN ASSERT SQLERRM='Administrator required'; END;
 ASSERT zc_private.player_privacy(20,10,'erase',33) ? 'error';
 result:=zc_private.player_privacy(20,10,'erase',NULL);
 ASSERT result->>'name'='Player #2' AND result->>'pending'='1';
 ASSERT (SELECT count(*) FROM public.auth)=1 AND (SELECT id_user FROM public.auth)=3;
 ASSERT (SELECT discord_id FROM zc_private.discord_watch)=33;
 ASSERT NOT EXISTS(SELECT FROM zc_private.discord_user_preference);
 ASSERT (SELECT count(*) FROM zc_private.donations)=2 AND (SELECT count(discord_userid) FROM zc_private.donations)=1;
 ASSERT (SELECT discord_id FROM public."user" WHERE id=2)=-1;
 UPDATE public."user" SET steam_name='Background' WHERE id=2;
 ASSERT (SELECT steam_name FROM public."user" WHERE id=2)='Player #2';
 PERFORM zc_private.restore_player_name(20,'New');
 ASSERT (SELECT steam_name FROM public."user" WHERE id=2)='New';
 PERFORM zc_private.player_privacy(20,10,'suppress',NULL);
 PERFORM zc_private.restore_player_name(20,'Suppressed');
 UPDATE public."user" SET steam_name='Background' WHERE id=2;
 ASSERT (SELECT steam_name FROM public."user" WHERE id=2)='Player #2';
 PERFORM zc_private.player_privacy(20,10,'release',NULL);
 ASSERT (SELECT steam_name FROM public."user" WHERE id=2)='Player #2';
 PERFORM zc_private.restore_player_name(20,'Return');
 ASSERT (SELECT steam_name FROM public."user" WHERE id=2)='Return';
 ASSERT (SELECT count(*) FROM zc_private.privacy_ghost)=1;
END $$;
UPDATE public."user" SET banned=true WHERE id=3;
GRANT SELECT ON public."user" TO zeepcentraal_graphql;
SET LOCAL ROLE zeepcentraal_graphql;
DO $$ BEGIN ASSERT (SELECT count(*) FROM public."user")=2; END $$;
RESET ROLE;
\ir ../../migrations/20261229221500_player_privacy/down.sql
ROLLBACK;
