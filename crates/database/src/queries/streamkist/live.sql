SELECT coalesce(jsonb_agg(l ORDER BY viewers DESC,id),'[]') AS payload FROM (
    SELECT DISTINCT ON (stream_id) stream_id AS id,user_id AS "userId",
        snapshot #>> '{stream,user_login}' AS login,snapshot #>> '{stream,user_name}' AS name,
        snapshot #>> '{stream,game_name}' AS game,snapshot #>> '{stream,game_id}' AS "gameId",
        snapshot #>> '{stream,title}' AS title,snapshot #> '{stream,viewer_count}' AS viewers
    FROM streamkist.streams
    WHERE is_live AND tracking_state='active' AND message_id IS NOT NULL
        AND updated_at>now()-interval '10 minutes'
        AND ($1='' OR snapshot #>> '{stream,game_id}'=$1) AND ($2='' OR user_id=$2)
    ORDER BY stream_id,updated_at DESC
) l;
