-- $1 UTC period (YYYY, YYYY-MM or empty), $2 game, $3 user, $4 metric, $5 offset
WITH settings AS (
    SELECT (now() AT TIME ZONE 'UTC')::date AS today,
        CASE WHEN $1='' THEN '-infinity'::date ELSE ($1 || CASE length($1) WHEN 4 THEN '-01-01' ELSE '-01' END)::date END AS first_day
), bounds AS (
    SELECT *, CASE WHEN $1='' THEN 'infinity'::date
        ELSE first_day + CASE length($1) WHEN 4 THEN interval '1 year' ELSE interval '1 month' END END AS last_day
    FROM settings
), events AS MATERIALIZED (
    SELECT stream_id,user_id,game_id,guild_id,
        (announced_at AT TIME ZONE 'UTC')::date AS day
    FROM streamkist.announcements
), broadcasts AS (
    SELECT stream_id,user_id,min(day) AS day
    FROM events WHERE $2='' OR game_id=$2 GROUP BY stream_id,user_id
), selected AS (
    SELECT b.* FROM broadcasts b,bounds WHERE day>=first_day AND day<last_day
), people AS (
    SELECT DISTINCT ON (user_id) user_id AS id,
        coalesce(nullif(snapshot #>> '{stream,user_name}',''),user_id) AS name,
        snapshot #>> '{stream,user_login}' AS login
    FROM streamkist.streams WHERE message_id IS NOT NULL ORDER BY user_id,updated_at DESC,streams.id DESC
), scores AS (
    SELECT b.user_id,count(DISTINCT b.stream_id) AS streams,count(DISTINCT b.day) AS days,
        count(DISTINCT e.guild_id) AS reach
    FROM selected b JOIN events e USING(stream_id,user_id),bounds
    WHERE ($2='' OR e.game_id=$2) AND e.day<last_day GROUP BY b.user_id
), ranked AS (
    SELECT p.*,s.streams,s.days,s.reach,
        rank() OVER (ORDER BY streams DESC) AS "streamRank",
        rank() OVER (ORDER BY days DESC) AS "dayRank",
        rank() OVER (ORDER BY reach DESC) AS "reachRank"
    FROM scores s JOIN people p ON p.id=s.user_id
), board AS (
    SELECT * FROM ranked WHERE $3='' OR id=$3
    ORDER BY CASE $4 WHEN 'days' THEN days WHEN 'reach' THEN reach ELSE streams END DESC,id
    LIMIT 100 OFFSET $5
), category_streams AS (
    SELECT game_id,stream_id,min(day) AS day FROM events
    WHERE $3='' OR user_id=$3 GROUP BY game_id,stream_id
), games AS (
    SELECT game_id AS id,name FROM streamkist.twitch_categories
    UNION ALL
    SELECT DISTINCT ON (a.game_id) a.game_id,coalesce(s.snapshot #>> '{stream,game_name}',a.game_id)
    FROM (SELECT DISTINCT game_id FROM events) a
    LEFT JOIN streamkist.streams s ON s.snapshot #>> '{stream,game_id}'=a.game_id AND s.message_id IS NOT NULL
    WHERE NOT EXISTS(SELECT FROM streamkist.twitch_categories t WHERE t.game_id=a.game_id)
), categories AS (
    SELECT g.id,g.name,count(c.stream_id) FILTER(WHERE day>=first_day AND day<last_day) AS streams,
        count(*) FILTER(WHERE day>=today-7 AND day<today) AS current,
        count(*) FILTER(WHERE day>=today-14 AND day<today-7) AS previous,
        count(c.stream_id) AS lifetime
    FROM games g LEFT JOIN category_streams c ON c.game_id=g.id CROSS JOIN bounds
    GROUP BY g.id,g.name HAVING $3='' OR count(c.stream_id)>0
), activity AS (
    SELECT to_char(day,CASE length($1) WHEN 7 THEN 'YYYY-MM-DD' WHEN 4 THEN 'YYYY-MM' ELSE 'YYYY' END) AS label,
        count(*) AS streams FROM selected WHERE $3='' OR user_id=$3 GROUP BY 1 ORDER BY 1
), recent AS (
    SELECT b.stream_id AS id,p.name,p.login,p.id AS "userId",b.day,
        (SELECT s.snapshot #>> '{stream,title}' FROM streamkist.streams s
         WHERE s.stream_id=b.stream_id AND s.message_id IS NOT NULL
         ORDER BY s.updated_at DESC LIMIT 1) AS title
    FROM selected b JOIN people p ON p.id=b.user_id WHERE $3='' OR b.user_id=$3
    ORDER BY day DESC,b.stream_id DESC LIMIT 12
), active_days AS (
    SELECT DISTINCT day FROM broadcasts WHERE $3<>'' AND user_id=$3
), streaks AS (
    SELECT count(*) AS length FROM (SELECT day-row_number() OVER (ORDER BY day)::int AS island FROM active_days) d GROUP BY island
), periods AS (
    SELECT user_id,period,count(DISTINCT b.stream_id) AS streams,count(DISTINCT b.day) AS days,
        count(DISTINCT guild_id) AS reach
    FROM broadcasts b JOIN events e USING(stream_id,user_id)
    CROSS JOIN LATERAL (VALUES(to_char(b.day,'YYYY')), (to_char(b.day,'YYYY-MM'))) t(period)
    WHERE $3<>'' AND to_char(e.day,'YYYY-MM') LIKE period||'%' GROUP BY user_id,period
), podiums AS (
    SELECT user_id,period,metric,score,rank() OVER(PARTITION BY period,metric ORDER BY score DESC) AS place
    FROM periods CROSS JOIN LATERAL (VALUES('streams',streams),('days',days),('reach',reach)) t(metric,score)
), awards AS (
    SELECT period,metric,score,place FROM podiums,bounds WHERE user_id=$3 AND place<=3
        AND period<>to_char(today,'YYYY') AND period<>to_char(today,'YYYY-MM') ORDER BY period DESC,metric
)
SELECT jsonb_build_object(
    'earliest',(SELECT min(day) FROM events),
    'estimated',EXISTS(SELECT FROM streamkist.announcements,bounds
        WHERE estimated AND recorded_at >= first_day AT TIME ZONE 'UTC'),
    'profile',(SELECT to_jsonb(p) FROM people p WHERE id=$3),
    'total',(SELECT count(*) FROM scores),
    'streams',(SELECT count(*) FROM selected WHERE $3='' OR user_id=$3),
    'board',coalesce((SELECT jsonb_agg(b) FROM board b),'[]'),
    'categories',coalesce((SELECT jsonb_agg(c ORDER BY streams DESC,name,id) FROM categories c),'[]'),
    'activity',coalesce((SELECT jsonb_agg(a) FROM activity a),'[]'),
    'recent',coalesce((SELECT jsonb_agg(r) FROM recent r),'[]'),
    'achievements',CASE WHEN $3<>'' THEN jsonb_build_object(
        'streams',(SELECT count(*) FROM broadcasts WHERE user_id=$3),
        'reach',(SELECT count(DISTINCT guild_id) FROM events WHERE user_id=$3),
        'streak',coalesce((SELECT max(length) FROM streaks),0),
        'record',(SELECT max(streams) FROM periods WHERE user_id=$3 AND length(period)=7),
        'awards',coalesce((SELECT jsonb_agg(a) FROM awards a),'[]')
    ) END
) AS payload;
