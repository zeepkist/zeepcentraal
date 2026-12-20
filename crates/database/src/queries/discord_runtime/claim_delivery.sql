WITH feed AS MATERIALIZED (
 SELECT * FROM zc_private.discord_guild_feed
 WHERE guild_id=$1 AND kind=$3 AND channel_id=$4 AND enabled FOR UPDATE
), claimed AS (
 INSERT INTO zc_private.discord_delivery AS d(guild_id,event_id,channel_id,status)
 SELECT $1,$2,$4,'pending' FROM feed WHERE cursor_event_id < $2
 ON CONFLICT (guild_id,event_id) DO UPDATE SET status='pending', channel_id=$4,
 message_id=NULL,last_error=NULL,date_updated=clock_timestamp()
 WHERE d.status='failed' OR (d.status='pending' AND d.date_updated < clock_timestamp()-interval '5 minutes')
 RETURNING xmin::text AS token
)
SELECT jsonb_build_object('token',(SELECT token FROM claimed),'sent',
 EXISTS(SELECT FROM feed WHERE cursor_event_id >= $2) OR
 EXISTS(SELECT FROM zc_private.discord_delivery WHERE guild_id=$1 AND event_id=$2 AND status='sent')) AS value
