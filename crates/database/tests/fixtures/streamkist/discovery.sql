-- The original broadcast reached two servers in January and a second game in February.
UPDATE streamkist.streams SET peak_viewers=CASE WHEN guild_id='2' THEN 85 ELSE 12 END,
    snapshot=jsonb_build_object('stream',jsonb_build_object('user_login','wopian','started_at','2025-01-31T23:30:00Z'),
        'ended_at',extract(epoch FROM timestamptz '2025-02-01 01:00Z')::bigint)
WHERE stream_id='first';
UPDATE streamkist.announcements SET announced_at='2025-01-31 23:30Z' WHERE game_id='9';
UPDATE streamkist.announcements SET announced_at='2025-02-01 00:15Z' WHERE game_id='8';
-- A reservation without a confirmed delivery must not count.
UPDATE streamkist.streams SET snapshot='{"stream":{"game_id":"8"}}' WHERE stream_id='second';
DO $$ BEGIN
    ASSERT NOT EXISTS (SELECT FROM streamkist.announcements WHERE stream_id='second');
END $$;
UPDATE streamkist.streams SET message_id=id::text,
    snapshot='{"stream":{"game_id":"8","user_login":"sample","title":"Racing"}}'
WHERE stream_id IN ('second','third');
UPDATE streamkist.streams SET snapshot='{"stream":{"game_id":"9"}}' WHERE stream_id='second';
UPDATE streamkist.streams SET snapshot='{"stream":{"game_id":"8"}}' WHERE stream_id='second';
DO $$ BEGIN
    ASSERT (SELECT count(*) FROM streamkist.announcements WHERE stream_id='second')=2;
END $$;
UPDATE streamkist.announcements SET announced_at='2025-02-02 12:00Z' WHERE stream_id IN ('second','third');
