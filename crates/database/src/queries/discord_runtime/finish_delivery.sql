WITH feed AS MATERIALIZED (
 SELECT * FROM zc_private.discord_guild_feed
 WHERE guild_id=$1 AND kind=$3 AND channel_id=$4 AND enabled FOR UPDATE
), finished AS (
 UPDATE zc_private.discord_delivery d SET status=CASE WHEN $6::bigint IS NULL THEN 'failed' ELSE 'sent' END,
 message_id=$6,last_error=$7,date_updated=clock_timestamp()
 FROM feed WHERE d.guild_id=$1 AND d.event_id=$2 AND d.channel_id=$4 AND d.status='pending'
 AND d.xmin::text=$5 AND feed.cursor_event_id < $2
 RETURNING d.message_id
), advanced AS (
 UPDATE zc_private.discord_guild_feed SET cursor_event_id=$2,date_updated=clock_timestamp()
 WHERE guild_id=$1 AND kind=$3 AND channel_id=$4 AND cursor_event_id < $2
 AND EXISTS(SELECT FROM finished WHERE message_id IS NOT NULL) RETURNING guild_id
)
SELECT to_jsonb(EXISTS(SELECT FROM finished) OR EXISTS(
 SELECT FROM zc_private.discord_delivery WHERE guild_id=$1 AND event_id=$2 AND status='sent' AND message_id=$6
)) AS value
