, settings AS (
    SELECT (now() AT TIME ZONE 'UTC')::date AS today,
        CASE WHEN $3='' THEN '-infinity'::date ELSE ($3 || CASE length($3) WHEN 4 THEN '-01-01' ELSE '-01' END)::date END AS first_day
), bounds AS (
    SELECT *, CASE WHEN $3='' THEN 'infinity'::date
        ELSE first_day + CASE length($3) WHEN 4 THEN interval '1 year' ELSE interval '1 month' END END AS last_day
    FROM settings
), events AS MATERIALIZED (
    SELECT stream_id,user_id,game_id,
        (announced_at AT TIME ZONE 'UTC')::date AS day
    FROM streamkist.announcements
), peaks AS (
    SELECT stream_id,max(peak_viewers) AS peak FROM streamkist.streams
    WHERE message_id IS NOT NULL GROUP BY stream_id
), broadcasts AS (
    SELECT stream_id,user_id,min(day) AS day,peak
    FROM events JOIN peaks USING(stream_id)
    WHERE (SELECT game FROM scope)='' OR game_id=(SELECT game FROM scope) GROUP BY stream_id,user_id,peak
), selected AS (
    SELECT b.* FROM broadcasts b,bounds WHERE day>=first_day AND day<last_day
), people AS (
    SELECT DISTINCT ON (user_id) user_id AS id,
        coalesce(nullif(snapshot #>> '{stream,user_name}',''),user_id) AS name,
        snapshot #>> '{stream,user_login}' AS login
    FROM streamkist.streams WHERE message_id IS NOT NULL ORDER BY user_id,updated_at DESC,streams.id DESC
), scores AS (
    SELECT user_id,count(*) AS streams,count(DISTINCT day) AS days,max(peak) AS peak
    FROM selected GROUP BY user_id
), ranked AS (
    SELECT p.*,s.streams,s.days,s.peak,
        rank() OVER (ORDER BY streams DESC) AS "streamRank",
        rank() OVER (ORDER BY days DESC) AS "dayRank",
        rank() OVER (ORDER BY peak DESC) AS "peakRank"
    FROM scores s JOIN people p ON p.id=s.user_id
), board AS (
    SELECT * FROM ranked WHERE (SELECT streamer FROM scope)='' OR id=(SELECT streamer FROM scope)
    ORDER BY CASE $4 WHEN 'days' THEN days WHEN 'peak' THEN peak ELSE streams END DESC,id
    LIMIT 100 OFFSET $5
), category_streams AS (
    SELECT game_id,stream_id,min(user_id) AS user_id,min(day) AS day FROM events
    WHERE (SELECT streamer FROM scope)='' OR user_id=(SELECT streamer FROM scope) GROUP BY game_id,stream_id
), categories AS (
    SELECT g.id,g.name,g.slug,count(c.stream_id) FILTER(WHERE day>=first_day AND day<last_day) AS streams,
        count(DISTINCT c.user_id) FILTER(WHERE day>=first_day AND day<last_day) AS streamers,
        max(p.peak) FILTER(WHERE day>=first_day AND day<last_day) AS "peakViewers",
        count(*) FILTER(WHERE day>=today-7 AND day<today) AS current,
        count(*) FILTER(WHERE day>=today-14 AND day<today-7) AS previous,
        count(c.stream_id) AS lifetime
    FROM games g LEFT JOIN category_streams c ON c.game_id=g.id
    LEFT JOIN peaks p ON p.stream_id=c.stream_id CROSS JOIN bounds
    GROUP BY g.id,g.name,g.slug HAVING (SELECT streamer FROM scope)='' OR count(c.stream_id)>0
), activity AS (
    SELECT to_char(day,CASE length($3) WHEN 7 THEN 'YYYY-MM-DD' WHEN 4 THEN 'YYYY-MM' ELSE 'YYYY' END) AS label,
        count(*) AS streams FROM selected WHERE (SELECT streamer FROM scope)='' OR user_id=(SELECT streamer FROM scope) GROUP BY 1 ORDER BY 1
), latest AS (
    SELECT b.stream_id AS id,p.name,p.login,p.id AS "userId",b.day
    FROM selected b JOIN people p ON p.id=b.user_id WHERE (SELECT streamer FROM scope)='' OR b.user_id=(SELECT streamer FROM scope)
    ORDER BY day DESC,b.stream_id DESC LIMIT 12
), recent AS (
    -- One broadcast can have multiple Discord messages with different tracking end times.
    SELECT b.*, m.title, m.peak AS "peakViewers",
        CASE WHEN m.stop >= m.start_time THEN floor(m.stop - m.start_time) END AS "durationSeconds"
    FROM latest b CROSS JOIN LATERAL (
        SELECT (array_agg(snapshot #>> '{stream,title}' ORDER BY updated_at DESC,id DESC))[1] AS title,
            max(peak_viewers) AS peak,
            min(CASE WHEN pg_input_is_valid(snapshot #>> '{stream,started_at}', 'timestamptz')
                THEN extract(epoch FROM (snapshot #>> '{stream,started_at}')::timestamptz) END) AS start_time,
            max(CASE WHEN snapshot->>'ended_at' ~ '^[0-9]+$' THEN (snapshot->>'ended_at')::numeric
                     WHEN is_live THEN extract(epoch FROM updated_at) END) AS stop
        FROM streamkist.streams WHERE stream_id=b.id AND message_id IS NOT NULL
    ) m
), active_days AS (
    SELECT DISTINCT day FROM broadcasts WHERE (SELECT streamer FROM scope)<>'' AND user_id=(SELECT streamer FROM scope)
), streaks AS (
    SELECT count(*) AS length FROM (SELECT day-row_number() OVER (ORDER BY day)::int AS island FROM active_days) d GROUP BY island
), periods AS (
    SELECT user_id,period,count(*) AS streams,count(DISTINCT b.day) AS days,max(peak) AS peak
    FROM broadcasts b
    CROSS JOIN LATERAL (VALUES(to_char(b.day,'YYYY')), (to_char(b.day,'YYYY-MM'))) t(period)
    WHERE (SELECT streamer FROM scope)<>'' GROUP BY user_id,period
), podiums AS (
    SELECT user_id,period,metric,score,rank() OVER(PARTITION BY period,metric ORDER BY score DESC) AS place
    FROM periods CROSS JOIN LATERAL (VALUES('streams',streams),('days',days),('peak',peak)) t(metric,score)
    WHERE score>0
), awards AS (
    SELECT period,metric,score,place FROM podiums,bounds WHERE user_id=(SELECT streamer FROM scope) AND place<=3
        AND period<>to_char(today,'YYYY') AND period<>to_char(today,'YYYY-MM') ORDER BY period DESC,metric
)
SELECT jsonb_build_object(
    'gameId',(SELECT game FROM scope),
    'earliest',(SELECT min(day) FROM events),
    'estimated',EXISTS(SELECT FROM streamkist.announcements,bounds
        WHERE estimated AND recorded_at >= first_day AT TIME ZONE 'UTC'),
    'profile',(SELECT to_jsonb(p) FROM people p WHERE id=(SELECT streamer FROM scope)),
    'total',(SELECT count(*) FROM scores),
    'streams',(SELECT count(*) FROM selected WHERE (SELECT streamer FROM scope)='' OR user_id=(SELECT streamer FROM scope)),
    'board',coalesce((SELECT jsonb_agg(b) FROM board b),'[]'),
    'categories',coalesce((SELECT jsonb_agg(c ORDER BY streams DESC,name,id) FROM categories c),'[]'),
    'activity',coalesce((SELECT jsonb_agg(a) FROM activity a),'[]'),
    'recent',coalesce((SELECT jsonb_agg(r ORDER BY day DESC,id DESC) FROM recent r),'[]'),
    'achievements',CASE WHEN (SELECT streamer FROM scope)<>'' THEN jsonb_build_object(
        'streams',(SELECT count(*) FROM broadcasts WHERE user_id=(SELECT streamer FROM scope)),
        'peak',(SELECT max(peak) FROM broadcasts WHERE user_id=(SELECT streamer FROM scope)),
        'streak',coalesce((SELECT max(length) FROM streaks),0),
        'record',(SELECT max(streams) FROM periods WHERE user_id=(SELECT streamer FROM scope) AND length(period)=7),
        'awards',coalesce((SELECT jsonb_agg(a) FROM awards a),'[]')
    ) END
) AS payload;
