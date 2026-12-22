SELECT coalesce(jsonb_agg(l ORDER BY viewers DESC,id),'[]') AS payload FROM (
    SELECT DISTINCT ON (stream_id) stream_id AS id,user_id AS "userId",
        snapshot #>> '{stream,user_login}' AS login,snapshot #>> '{stream,user_name}' AS name,
        (SELECT slug FROM games WHERE id=snapshot #>> '{stream,game_id}') AS slug,
        snapshot #>> '{stream,game_name}' AS game,snapshot #>> '{stream,game_id}' AS "gameId",
        snapshot #>> '{stream,title}' AS title,snapshot #> '{stream,viewer_count}' AS viewers
    FROM streamkist.streams
    WHERE is_live AND tracking_state='active' AND message_id IS NOT NULL
        AND updated_at>now()-interval '10 minutes'
        AND ((SELECT game FROM scope)='' OR snapshot #>> '{stream,game_id}'=(SELECT game FROM scope)) AND ((SELECT streamer FROM scope)='' OR user_id=(SELECT streamer FROM scope))
    ORDER BY stream_id,updated_at DESC
) l;
