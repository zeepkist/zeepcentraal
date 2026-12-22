-- $1 category and $2 streamer are Twitch IDs or @-prefixed public names.
WITH category_names AS (
    SELECT game_id AS id,name FROM streamkist.twitch_categories
    UNION ALL
    (SELECT DISTINCT ON (s.snapshot #>> '{stream,game_id}')
        s.snapshot #>> '{stream,game_id}', s.snapshot #>> '{stream,game_name}'
    FROM streamkist.streams s
    WHERE s.message_id IS NOT NULL AND nullif(s.snapshot #>> '{stream,game_id}','') IS NOT NULL
      AND NOT EXISTS (SELECT FROM streamkist.twitch_categories t WHERE t.game_id=s.snapshot #>> '{stream,game_id}')
    ORDER BY s.snapshot #>> '{stream,game_id}',s.updated_at DESC,s.id DESC)
), slugs AS (
    SELECT id,coalesce(nullif(name,''),id) AS name,
        trim(both '-' FROM regexp_replace(lower(name),'[^a-z0-9]+','-','g')) AS slug
    FROM category_names
), games AS (
    SELECT id,name,CASE WHEN nullif(slug,'') IS NULL OR count(*) OVER (PARTITION BY slug)>1
        THEN coalesce(slug,'') || '~' || id ELSE slug END AS slug
    FROM slugs
), scope AS (
    SELECT CASE WHEN left($1,1)='@' THEN (SELECT id FROM games WHERE slug=substr($1,2) LIMIT 1)
                ELSE $1 END AS game,
           CASE WHEN left($2,1)='@' THEN (
               SELECT user_id FROM streamkist.streams
               WHERE message_id IS NOT NULL AND lower(snapshot #>> '{stream,user_login}')=substr($2,2)
               ORDER BY updated_at DESC,id DESC LIMIT 1
           ) ELSE $2 END AS streamer
)
