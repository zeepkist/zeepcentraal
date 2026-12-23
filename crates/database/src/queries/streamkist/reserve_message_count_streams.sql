-- Retries and additional channel deliveries share the stream's slot.
SELECT count(DISTINCT s.stream_id)
FROM streamkist.streams s
JOIN streamkist.channels c ON c.id = s.policy_watch_id
WHERE s.guild_id = $1 AND c.game_id = $2 AND s.stream_id <> $3
  AND c.deleted_at IS NULL AND (s.tracking_state = 'active' OR s.activation_pending)
