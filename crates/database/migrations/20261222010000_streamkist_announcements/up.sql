CREATE TABLE streamkist.announcements (
    stream_id text NOT NULL,
    game_id text NOT NULL,
    guild_id text NOT NULL,
    user_id text NOT NULL,
    announced_at timestamptz NOT NULL,
    estimated boolean NOT NULL DEFAULT false,
    recorded_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (stream_id, game_id, guild_id)
);
CREATE INDEX streamkist_announcements_game ON streamkist.announcements(game_id, stream_id);
CREATE INDEX streamkist_announcements_user ON streamkist.announcements(user_id, announced_at);

CREATE INDEX streamkist_streams_delivered ON streamkist.streams(stream_id, updated_at DESC)
    WHERE message_id IS NOT NULL;

-- Old snapshots can reflect a later edit. Only infer the original watched category.
INSERT INTO streamkist.announcements(stream_id,game_id,guild_id,user_id,announced_at,estimated)
SELECT s.stream_id, c.game_id, s.guild_id, s.user_id, min(s.created_at), true
FROM streamkist.streams s JOIN streamkist.channels c ON c.id=s.watch_id
WHERE s.message_id IS NOT NULL
GROUP BY s.stream_id,c.game_id,s.guild_id,s.user_id;

CREATE FUNCTION streamkist.record_announcement() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    game text;
BEGIN
    -- A recovered send may already be paused by the time Discord returns its ID.
    IF NEW.tracking_state='active' THEN
        game := NEW.snapshot #>> '{stream,game_id}';
    ELSIF OLD.message_id IS NULL AND OLD.activation_pending THEN
        game := OLD.snapshot #>> '{stream,game_id}';
    END IF;
    IF nullif(game,'') IS NOT NULL AND
       (OLD.message_id IS NULL OR game IS DISTINCT FROM OLD.snapshot #>> '{stream,game_id}'
        OR OLD.tracking_state <> 'active') THEN
        INSERT INTO streamkist.announcements(stream_id,game_id,guild_id,user_id,announced_at)
        VALUES(NEW.stream_id,game,NEW.guild_id,NEW.user_id,statement_timestamp())
        ON CONFLICT DO NOTHING;
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER record_announcement AFTER UPDATE OF message_id,snapshot ON streamkist.streams
FOR EACH ROW WHEN (NEW.message_id IS NOT NULL) EXECUTE FUNCTION streamkist.record_announcement();
