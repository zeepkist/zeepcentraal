-- Rank only public finishes. Use a single fastest run per player and level.
INSERT INTO cards
SELECT
    sid,
    103,
    jsonb_build_array(count(*) FILTER (WHERE place <= 16), count(*) FILTER (WHERE place <= 5), count(*) FILTER (WHERE place <= 3), count(*) FILTER (WHERE place = 1))
FROM
    medals
GROUP BY
    sid;

INSERT INTO cards SELECT DISTINCT ON (m.sid)
    m.sid,
    114,
    jsonb_build_array(m.hash, round((runner.seconds - m.seconds) * 1000), runner.sid::text)
FROM
    medals m
    JOIN medals runner USING (lid)
WHERE
    m.place = 1
    AND runner.place = 2
    AND m.tier = 6
    AND m.holders = 1
ORDER BY
    m.sid,
    runner.seconds - m.seconds DESC,
    m.lid,
    runner.sid;

INSERT INTO cards SELECT DISTINCT ON (m.sid)
    m.sid,
    115,
    jsonb_build_array(m.hash, runner.sid::text, round((runner.seconds - t.apex) * 1000))
FROM
    medals m
    JOIN medals runner USING (lid)
    JOIN tracks t ON t.id = m.lid
WHERE
    m.tier = 6
    AND m.holders = 1
    AND runner.place = 2
ORDER BY
    m.sid,
    runner.seconds - t.apex,
    m.lid,
    runner.sid;

INSERT INTO cards WITH changes AS (
    SELECT
        sid,
        lid,
        stamp,
        lead(stamp, 1, finish) OVER (PARTITION BY lid ORDER BY stamp,
            id) ended
    FROM runs,
    period
    WHERE wr
) SELECT DISTINCT ON (sid)
    sid,
109,
jsonb_build_array(hash, ended::date - stamp::date, stamp::date)
FROM
    changes
    JOIN tracks ON id = lid
WHERE
    ended::date > stamp::date
ORDER BY
    sid,
    ended - stamp DESC,
    lid;

INSERT INTO cards WITH first_apex AS (
    SELECT
        sid,
        lid,
        min(stamp) stamp
    FROM
        runs
        JOIN tracks t ON t.id = lid
    WHERE
        seconds <= apex
    GROUP BY
        sid,
        lid
),
duration AS (
    SELECT
        *,
        row_number() OVER w pos,
            lead(stamp, 1, finish) OVER w ended
            FROM first_apex,
            period
WINDOW w AS (PARTITION BY lid ORDER BY stamp,
    sid)
) SELECT DISTINCT ON (sid)
    sid,
    113,
    jsonb_build_array(hash, ended::date - stamp::date)
FROM
    duration
    JOIN tracks ON id = lid
WHERE
    pos = 1
    AND ended::date > stamp::date
ORDER BY
    sid,
    ended - stamp DESC,
    lid;

INSERT INTO cards WITH first_runs AS (
    SELECT DISTINCT ON (sid,
        lid)
        sid,
        lid,
        seconds
    FROM
        runs
    ORDER BY
        sid,
        lid,
        stamp,
        id
),
places AS (
    SELECT
        *,
        rank() OVER (PARTITION BY lid ORDER BY seconds) initial
    FROM first_runs
) SELECT DISTINCT ON (sid)
    sid,
107,
jsonb_build_array(hash, initial, place, initial - place)
FROM
    places
    JOIN medals USING (sid,
        lid)
WHERE
    initial > place
ORDER BY
    sid,
    initial - place DESC,
    lid;

INSERT INTO cards WITH valuable AS (
    SELECT
        m.*,
        c.level_points score,
        row_number() OVER (PARTITION BY m.sid ORDER BY c.level_points DESC,
            m.lid) pos
    FROM medals m
    JOIN public.user_point_contribution c ON c.id_record = m.id
    WHERE c.record_eligible
    AND c.level_points > 0
)
SELECT
    sid,
102,
jsonb_agg(value ORDER BY pos, ord)
FROM
    valuable
    CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(hash, pos, score))
    WITH ORDINALITY a (value, ord)
WHERE
    pos <= 5
GROUP BY
    sid;

INSERT INTO cards
SELECT
    0,
    86,
    jsonb_agg(value ORDER BY pos, ord)
FROM (
    SELECT
        m.*,
        c.level_points,
        row_number() OVER (ORDER BY c.level_points DESC, m.id) pos
    FROM medals m
    JOIN public.user_point_contribution c ON c.id_record = m.id
WHERE c.record_eligible
    AND c.level_points > 0
    AND m.place = 1) a
    CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(hash, round(seconds * 1000), id, level_points))
    WITH ORDINALITY b (value, ord)
WHERE
    pos <= 3
HAVING
    count(*) > 0;

INSERT INTO cards WITH snapshots AS (
    SELECT DISTINCT ON (sid,
        k)
        sid,
        k,
        h.rank
    FROM
        people p
        JOIN totals ON OWNER = sid
        CROSS JOIN period
        CROSS JOIN (
            VALUES (1),
                (4),
                (7),
                (10),
                (12)) months (k)
            JOIN public.user_points_history h ON h.id_user = p.id
                AND h.date_created < start_at + make_interval(months => k)
            ORDER BY
                sid,
                k,
                h.date_created DESC,
                h.id DESC
)
SELECT
    OWNER,
    100,
    jsonb_agg(rank ORDER BY k) || jsonb_build_array(data -> 0, data -> 1, (data ->> 0)::int - (data ->> 1)::int)
FROM
    snapshots
JOIN cards ON OWNER = sid
    AND code = 89
GROUP BY
    OWNER,
    data
HAVING
    count(*) = 5
    AND min(rank) > 0;

INSERT INTO cards WITH ranking AS (
    SELECT
        OWNER,
        (data ->> 1)::int place,
        (data ->> 3)::bigint points
    FROM
        cards
    WHERE
        code = 89
        AND (data ->> 1)::int > 0
),
rivals AS (
    SELECT
        *,
        lag(OWNER) OVER w rival,
            lag(place) OVER w other,
                lag(points) OVER w score
                FROM ranking
WINDOW w AS (ORDER BY place,
    OWNER)
)
SELECT
    OWNER,
    101,
    jsonb_build_array(rival::text, other, place, abs(score - points))
FROM
    rivals
WHERE
    rival IS NOT NULL;

INSERT INTO cards
SELECT
    0,
    84,
    jsonb_build_array(OWNER::text, data -> 1, levels, wrs)
FROM
    cards
    JOIN totals USING (OWNER)
WHERE
    code = 89
    AND (data ->> 1)::int > 0
ORDER BY
    (data ->> 1)::int,
    OWNER
LIMIT 1;

INSERT INTO cards WITH before_year AS (
    SELECT
        p.sid,
        count(*) records,
        sum(distance::float8) / 1000 km
    FROM
        public.record r
        JOIN people p ON p.id = r.id_user
        LEFT JOIN public.record_statistic ON id_record = r.id,
        period
    WHERE
        r.record_eligible
        AND r.date_created >= start_at - interval '1 year'
        AND r.date_created < start_at
    GROUP BY
        p.sid
)
SELECT
    OWNER,
    99,
    jsonb_build_array(100.0 * (n - records) / records, 100 * (d.km - b.km) / nullif (b.km, 0))
FROM
    totals
    JOIN before_year b ON sid = OWNER
    LEFT JOIN driving d USING (OWNER);

INSERT INTO cards
SELECT
    p.sid,
    132,
    jsonb_build_array(count(*), (array_agg(challenger::text ORDER BY gap, p.lid))[1], round(min(gap) * 1000))
FROM
    published p
    JOIN tracks t ON t.id = p.lid
    JOIN LATERAL (
        SELECT
            m.sid challenger,
            m.seconds - author gap
        FROM
            medals m
        WHERE
            m.lid = p.lid
            AND m.sid <> p.sid
        ORDER BY
            m.seconds,
            m.sid
        LIMIT 1) a ON gap > 0
GROUP BY
    p.sid;

INSERT INTO cards WITH reached AS (
    SELECT
        p.sid,
        count(DISTINCT r.sid) racers,
        sum(seconds) / 3600 hours
    FROM
        published p
        JOIN runs r USING (lid)
    GROUP BY
        p.sid
)
SELECT
    OWNER,
    146,
    jsonb_build_array(100.0 * score / nullif (blocks, 0), 100.0 * racers / nullif (blocks, 0), 100 * hours / nullif (blocks, 0))
FROM
    builds
    LEFT JOIN reached ON sid = OWNER
    LEFT JOIN scores USING (OWNER)
WHERE
    code = 73;

-- Logic block IDs from block-meshes-v6 hideLogicBlock conditions.
CREATE TEMP TABLE logic ON COMMIT DROP AS
SELECT
    lid, sum(placements) n
FROM
    pieces
WHERE
    block IN (2414, 2415, 2416, 2417, 2418, 2419, 2420, 2425, 2426, 2427, 2428, 2429, 2430, 2431, 2432, 2433, 2434, 2435, 2436, 2437, 2438, 2439, 2440, 2441, 2442, 2443, 2444, 2446, 2448, 2449, 2450, 2451, 2452, 2453, 2455, 2456, 2457, 2458, 2505, 2506, 2507, 2513)
GROUP BY
    lid
HAVING
    sum(placements) > 0;

INSERT INTO scores
SELECT
    sid,
    72,
    sum(n)
FROM
    releases
    JOIN logic USING (lid)
GROUP BY
    sid;

INSERT INTO cards
SELECT
    sid,
    145,
    jsonb_build_array(sum(n), count(*), (array_agg(hash ORDER BY n DESC, lid))[1])
FROM
    releases
    JOIN logic USING (lid)
GROUP BY
    sid;

INSERT INTO cards
SELECT
    0,
    34,
    jsonb_build_array(sum(n), 100.0 * count(n) / nullif (count(*), 0), avg(n), (array_agg(hash ORDER BY n DESC NULLS LAST, lid))[1])
FROM
    releases
    LEFT JOIN logic USING (lid)
HAVING
    sum(n) > 0;

INSERT INTO cards WITH tally AS (
    SELECT
        id_contest,
        vote_type,
        lid,
        count(*) n,
        rank() OVER (PARTITION BY id_contest,
            vote_type ORDER BY count(*) DESC) pos
    FROM ballots
GROUP BY id_contest,
vote_type,
lid
)
SELECT
    p.sid,
    155,
    jsonb_build_array(count(*) FILTER (WHERE vote_type = 3), count(*) FILTER (WHERE vote_type = 2), (array_agg(s.hash ORDER BY pos, n DESC, s.lid))[1])
FROM
    tally
    JOIN submissions s USING (lid, id_contest)
    JOIN people p ON p.sid::text = ANY (s.authors)
WHERE
    pos <= 4
    AND vote_type IN (2, 3)
GROUP BY
    p.sid;

INSERT INTO cards
SELECT
    0,
    38,
    jsonb_build_array((array_agg(hash ORDER BY n DESC, lid) FILTER (WHERE vote_type = 3))[1], (array_agg(hash ORDER BY n DESC, lid) FILTER (WHERE vote_type = 2))[1], (array_agg(hash ORDER BY n DESC, lid) FILTER (WHERE vote_type = 1))[1])
FROM (
    SELECT
        vote_type,
        lid,
        count(*) n
    FROM
        ballots
    GROUP BY
        vote_type,
        lid) a
    JOIN tracks ON id = lid
HAVING
    count(*) > 0;

CREATE TEMP TABLE featured ON COMMIT DROP AS
SELECT
    *
FROM (
    SELECT
        *, row_number() OVER (PARTITION BY series ORDER BY entrants DESC, event_id) pos
    FROM ( SELECT DISTINCT ON (series, workshop_id)
        series, event_id, slug, count(*) entrants, workshop_id, file_uid, file_author, author_id, hash, name, image_url
    FROM events
    JOIN tracks ON id = lid
WHERE series < 3
    AND workshop_id > 0
    AND file_uid <> '' AND file_author<>''
    AND name <> '' AND image_url<>''
GROUP BY series, event_id, slug, workshop_id, file_uid, file_author, author_id, hash, name, image_url ORDER BY series, workshop_id, count(*) DESC, event_id) x) y
WHERE
    pos <= 2;

INSERT INTO cards
SELECT
    0,
    85,
    jsonb_build_array('events', count(DISTINCT sid), (
            SELECT
                sid::text
            FROM events
            WHERE
                series = 3
                AND place = 1 ORDER BY stamp DESC, sid LIMIT 1), NULL, NULL, NULL, NULL, NULL)
FROM
    events
HAVING
    count(*) > 0;

UPDATE
    cards
SET
    data = data || (
        SELECT
            jsonb_agg(workshop_id ORDER BY series, pos)
        FROM
            featured)
    WHERE
        OWNER = 0
        AND code = 83
        AND EXISTS (
            SELECT
            FROM
                featured);

-- Compare like-for-like finishes against last year.
WITH previous AS (
    SELECT
        p.sid,
        count(*) n
    FROM
        public.track_tournament_result r
        JOIN people p ON p.id = r.id_user
        JOIN public.track_tournament t ON t.id = r.id_tournament,
        period
    WHERE
        r.rank = 1
        AND t.finalized_at IS NOT NULL
        AND t.start_at >= period.start_at - interval '1 year'
        AND t.start_at < period.start_at
    GROUP BY
        p.sid
    UNION ALL
    SELECT
        p.sid,
        count(*)
    FROM
        public.zsl_round_result r
        JOIN people p ON p.id = r.id_user
        JOIN public.zsl_round t ON t.id = r.id_round,
        period
    WHERE
        r.position = 1
        AND t.event_date >= start_at - interval '1 year'
        AND t.event_date < start_at
    GROUP BY
        p.sid
),
wins AS (
    SELECT
        sid,
        sum(n) n
    FROM
        previous
    GROUP BY
        sid
),
apex AS (
    SELECT
        p.sid,
        count(DISTINCT t.id) n
    FROM
        public.record r
        JOIN tracks t ON r.id_level = t.id
        JOIN people p ON p.id = r.id_user,
        period
    WHERE
        r.record_eligible
        AND r.time <= t.apex
        AND r.date_created >= start_at - interval '1 year'
        AND r.date_created < start_at
    GROUP BY
        p.sid
)
UPDATE
    cards c
SET
    data = c.data || jsonb_build_array(100.0 * (t.x - a.n) / a.n, 100.0 * (coalesce(w.n, 0) - v.n) / v.n)
FROM
    tiers t
    LEFT JOIN apex a ON t.owner = a.sid
    LEFT JOIN wins v ON t.owner = v.sid
    LEFT JOIN (
        SELECT
            sid,
            count(*) n
        FROM
            events
        WHERE
            place = 1
        GROUP BY
            sid) w ON t.owner = w.sid
WHERE
    c.code = 99
    AND c.owner = t.owner;

-- Use actual block and paint IDs. Labels belong to the web app.
WITH grouped AS (
    SELECT
        coalesce(sid, 0)
        OWNER,
        paint,
        sum(uses) n
    FROM
        pieces
        JOIN published USING (lid)
    WHERE
        paint IS NOT NULL
    GROUP BY
        GROUPING SETS ((sid, paint), (paint))
),
ranked AS (
    SELECT
        *,
        row_number() OVER (PARTITION BY OWNER ORDER BY n DESC,
            paint) pos,
        sum(n) OVER (PARTITION BY OWNER) total
    FROM grouped
),
palette AS (
    SELECT
        OWNER,
        CASE WHEN pos <= CASE WHEN OWNER = 0 THEN
            7
        ELSE
            5
        END THEN
            paint
        END paint,
        round(100 * sum(n) / max(total), 4) share
    FROM
        ranked
    GROUP BY
        OWNER,
        CASE WHEN pos <= CASE WHEN OWNER = 0 THEN
            7
        ELSE
            5
        END THEN
            paint
        END
)
INSERT INTO cards
SELECT
    OWNER,
    CASE WHEN OWNER = 0 THEN
        30
    ELSE
        140
    END,
    jsonb_agg(item ORDER BY paint IS NULL, share DESC, paint, ord) || jsonb_build_array((
        SELECT
            count(*)
        FROM grouped g
        WHERE
            g.owner = p.owner))
FROM
    palette p
    CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(paint, share))
    WITH ORDINALITY x (item, ord)
GROUP BY
    OWNER;

INSERT INTO cards
SELECT
    0,
    28,
    jsonb_agg(item ORDER BY n DESC, block, ord)
FROM (
    SELECT
        *
    FROM
        tools
    WHERE
        OWNER = 0
    ORDER BY
        n DESC,
        block
    LIMIT 3) b
    CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(block, n))
    WITH ORDINALITY x (item, ord)
HAVING
    count(*) > 0;

INSERT INTO cards
SELECT
    0,
    31,
    jsonb_agg(item ORDER BY n DESC, block, paint, ord)
FROM (
    SELECT
        block,
        paint,
        sum(uses) n
    FROM
        pieces
    WHERE
        paint IS NOT NULL
    GROUP BY
        block,
        paint
    ORDER BY
        n DESC,
        block,
        paint
    LIMIT 3) a
    CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(block, paint, n))
    WITH ORDINALITY x (item, ord)
HAVING
    count(*) > 0;

INSERT INTO cards WITH progression AS (
    SELECT DISTINCT ON (sid,
        k)
        sid,
        k,
        place
    FROM
        events
        CROSS JOIN (
            VALUES (1),
                (4),
                (7),
                (10),
                (12)) months (k)
        WHERE
            extract(month FROM stamp) <= k
        ORDER BY
            sid,
            k,
            stamp DESC,
            series,
            event_id
),
series AS (
    SELECT
        sid,
        jsonb_agg(place ORDER BY k) points
    FROM
        progression
    GROUP BY
        sid
)
SELECT
    sid,
    160,
    points || jsonb_build_array(points -> 0, points -> - 1, (points ->> 0)::int - (points ->> - 1)::int)
FROM
    series
WHERE
    jsonb_array_length(points) = 5;

UPDATE
    cards
SET
    data = data || jsonb_build_array((
        SELECT
            avg(types)
        FROM variety), (
        SELECT
            count(*)
        FROM tools
        WHERE
            OWNER = 0))
WHERE
    OWNER = 0
    AND code = 26
    AND jsonb_array_length(data) = 18;

UPDATE
    cards
SET
    data = data || jsonb_build_array(fastest.hash)
FROM (
        SELECT
            t.hash
        FROM runs
        JOIN tracks t ON t.id = lid
        JOIN public.record_statistic s ON s.id_record = runs.id
        WHERE
            s.average_speed > 0 ORDER BY s.average_speed DESC, runs.id LIMIT 1) fastest
WHERE
    OWNER = 0
    AND code = 15;
