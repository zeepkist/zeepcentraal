CREATE TEMP TABLE votes ON COMMIT DROP AS
SELECT
    sid, id_level lid, value, author_id
FROM
    public.vote v
    JOIN people p ON p.id = v.id_user
    JOIN tracks t ON t.id = v.id_level, period
WHERE
    v.date_created >= start_at
    AND v.date_created < finish;

INSERT INTO cards
SELECT
    coalesce(sid, 0),
    CASE WHEN sid IS NULL THEN
        23
    ELSE
        148
    END,
    jsonb_build_array(count(*) FILTER (WHERE value = -2), count(*) FILTER (WHERE value = -1), count(*) FILTER (WHERE value = 0), count(*) FILTER (WHERE value = 1), count(*) FILTER (WHERE value = 2))
FROM
    votes
GROUP BY
    GROUPING SETS ((sid),
        ());

INSERT INTO scores
SELECT
    sid,
    81,
    count(*)
FROM
    votes
WHERE
    value > 0
GROUP BY
    sid;

INSERT INTO cards
SELECT
    sid,
    c,
    jsonb_agg(item ORDER BY pos, ord)
FROM (
    SELECT
        sid,
        c,
        author_id,
        count(*) n,
        row_number() OVER (PARTITION BY sid, c ORDER BY count(*) DESC,
            author_id) pos
    FROM votes
    CROSS JOIN (
    VALUES (149),
    (150)) v (c)
WHERE value > 0
    AND (c = 150
        OR value = 2)
        AND author_id IS NOT NULL
    GROUP BY sid,
    c,
    author_id) a
    CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(author_id::text, pos, n))
    WITH ORDINALITY x (item, ord)
WHERE
    pos <= 3
GROUP BY
    sid,
    c;

CREATE TEMP TABLE ratings ON COMMIT DROP AS
SELECT
    lid, count(*) n, (avg(value) + 2) * 25 rating, count(*) FILTER (WHERE value = -2) bad, count(*) FILTER (WHERE value = -1) low, count(*) FILTER (WHERE value = 0) neutral, count(*) FILTER (WHERE value = 1) good, count(*) FILTER (WHERE value = 2) great
FROM
    votes
GROUP BY
    lid;

WITH top AS (
    SELECT
        hash,
        rank() OVER (ORDER BY good + great DESC) place,
        good + great n,
        row_number() OVER (ORDER BY good + great DESC,
            lid) pos
    FROM ratings
    JOIN tracks ON id = lid
    WHERE name IS NOT NULL
),
ROWS AS (
    SELECT
        jsonb_agg(item ORDER BY pos, ord) ranking
    FROM
        top
        CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(hash, place, n))
        WITH ORDINALITY a (item, ord)
    WHERE
        pos <= 3
)
UPDATE
    cards
SET
    data = data || ranking
FROM
    ROWS
WHERE
    code = 23
    AND ranking IS NOT NULL;

INSERT INTO cards
SELECT
    sid,
    130,
    jsonb_build_array(sum(bad), sum(low), sum(good), sum(great), sum(n), 100 * sum(good + great) / sum(n))
FROM
    published
    JOIN ratings USING (lid)
GROUP BY
    sid;

INSERT INTO cards
SELECT
    sid,
    126,
    jsonb_agg(item ORDER BY pos, ord)
FROM (
    SELECT
        *,
        row_number() OVER (PARTITION BY sid ORDER BY rating DESC, n DESC, lid) pos
    FROM published
    JOIN ratings USING (lid)) a
    CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(hash, bad, low, neutral, good, great))
    WITH ORDINALITY x (item, ord)
WHERE
    pos <= 3
GROUP BY
    sid;

INSERT INTO scores
SELECT
    sid,
    c,
    s
FROM (
    SELECT
        sid,
        sum(good + great) positive,
        sum(great) plus,
        max(rating) FILTER (WHERE n >= 15) best,
        min(blocks) FILTER (WHERE n >= 25
            AND rating >= 90) tiny
    FROM
        releases
        JOIN ratings USING (lid)
    GROUP BY
        sid) a
    CROSS JOIN LATERAL (
        VALUES (73, positive),
            (74, plus),
            (75, best),
            (67, tiny)) v (c, s);

INSERT INTO cards
SELECT
    p.sid,
    170,
    jsonb_build_array(count(*))
FROM
    public.favourite f
    JOIN people p ON p.id = f.id_user
    JOIN tracks t ON t.id = f.id_level,
    period
WHERE
    f.date_created >= start_at
    AND f.date_created < finish
GROUP BY
    p.sid;

CREATE TEMP TABLE events ON COMMIT DROP AS
SELECT
    p.sid, t.type series, t.id event_id, t.start_at stamp, t.id_level lid, r.rank place, r.points, r.time::float8 seconds, t.slug
FROM
    public.track_tournament t
    JOIN public.track_tournament_result r ON r.id_tournament = t.id
    JOIN people p ON p.id = r.id_user, period
WHERE
    t.start_at >= period.start_at
    AND t.start_at < finish
    AND t.finalized_at IS NOT NULL
UNION ALL
SELECT
    p.sid, 3, t.id, t.event_date, NULL, r.position, r.points, NULL, t.name
FROM
    public.zsl_round t
    JOIN public.zsl_round_result r ON r.id_round = t.id
    JOIN people p ON p.id = r.id_user, period
WHERE
    t.event_date >= start_at
    AND t.event_date < finish
    AND r.position > 0;

CREATE TEMP TABLE first_wins ON COMMIT DROP AS SELECT DISTINCT
    e.sid, e.series
FROM
    events e
    JOIN people p USING (sid), period
WHERE
    e.series < 3
    AND e.place = 1
    AND NOT EXISTS (
        SELECT
        FROM
            public.track_tournament_result r
            JOIN public.track_tournament t ON t.id = r.id_tournament
        WHERE
            r.id_user = p.id
            AND r.rank = 1
            AND t.type = e.series
            AND t.start_at < period.start_at
            AND t.finalized_at IS NOT NULL);

INSERT INTO cards
SELECT
    0,
    CASE series
    WHEN 2 THEN
        39
    WHEN 0 THEN
        40
    ELSE
        41
    END,
    jsonb_build_array(count(DISTINCT event_id), count(DISTINCT sid), count(*), count(DISTINCT sid) FILTER (WHERE place = 1), (
            SELECT
                count(*)
            FROM first_wins w
            WHERE
                w.series = events.series))
FROM
    events
WHERE
    series < 3
GROUP BY
    series;

INSERT INTO cards
SELECT
    0,
    35,
    jsonb_build_array(count(DISTINCT event_id), count(DISTINCT sid), count(*), max(entrants))
FROM (
    SELECT
        *,
        count(*) OVER (PARTITION BY event_id) entrants
    FROM events
WHERE series = 3) e;

INSERT INTO cards
SELECT
    sid,
    151,
    jsonb_build_array(count(*), count(*) FILTER (WHERE place = 1), count(*) FILTER (WHERE place <= 3), count(DISTINCT lid))
FROM
    events
GROUP BY
    sid;

WITH calendar AS (
    SELECT
        type,
        id,
        row_number() OVER (PARTITION BY type ORDER BY t.start_at,
            id) pos
    FROM public.track_tournament t,
    period
    WHERE t.start_at >= period.start_at
    AND t.start_at < finish
    AND finalized_at IS NOT NULL
),
SEQUENCE AS
    (
        SELECT
            sid,
            series,
            pos - row_number() OVER (PARTITION BY sid,
                series ORDER BY pos) grp
        FROM events
        JOIN calendar ON id = event_id
            AND type = series
),
streak AS (
    SELECT
        sid,
        series,
        count(*) n
    FROM
        SEQUENCE
GROUP BY
    sid,
    series,
    grp
)
INSERT INTO cards
SELECT
    sid,
    CASE series
    WHEN 2 THEN
        156
    WHEN 0 THEN
        157
    WHEN 1 THEN
        158
    ELSE
        153
    END,
    CASE WHEN series = 3 THEN
        jsonb_build_array(min(place), round(avg(place), 2), count(*) FILTER (WHERE place = 1), count(*) FILTER (WHERE place <= 3))
    ELSE
        jsonb_build_array(count(*), count(*) FILTER (WHERE place = 1), count(*) FILTER (WHERE place <= 3), min(place), round(avg(place), 2), sum(points), (
                SELECT
                    max(n)
                FROM streak s
            WHERE
                s.sid = events.sid
                AND s.series = events.series))
    END
FROM
    events
GROUP BY
    sid,
    series;

INSERT INTO cards
SELECT
    e.sid,
    152,
    jsonb_build_array(count(*), sum(e.points), (array_agg(s.position ORDER BY stamp DESC))[1])
FROM
    events e
    JOIN public.zsl_round r ON r.id = e.event_id
    JOIN people p ON p.sid = e.sid
    LEFT JOIN public.zsl_season_result s ON s.id_user = p.id
        AND s.id_season = r.id_season
WHERE
    e.series = 3
GROUP BY
    e.sid;

INSERT INTO scores
SELECT
    sid,
    CASE series
    WHEN 2 THEN
        76
    WHEN 0 THEN
        77
    WHEN 1 THEN
        78
    ELSE
        79
    END,
    count(*)
FROM
    events
WHERE
    place = 1
GROUP BY
    sid,
    series;

INSERT INTO scores
SELECT
    sid,
    80,
    count(*)
FROM
    events
GROUP BY
    sid;

CREATE TEMP TABLE margins ON COMMIT DROP AS
SELECT
    e.sid, e.slug, e.lid, round((r.seconds - e.seconds) * 1000) gap
FROM
    events e
    JOIN events r USING (series, event_id)
WHERE
    e.place = 1
    AND r.place = 2
    AND e.seconds IS NOT NULL;

INSERT INTO cards
SELECT
    0,
    42,
    jsonb_build_array(min(gap), max(gap), (array_agg(hash ORDER BY gap, lid))[1])
FROM
    margins
    JOIN tracks ON id = lid;

INSERT INTO cards SELECT DISTINCT ON (sid)
    sid,
    159,
    jsonb_build_array(gap, slug, hash)
FROM
    margins
    JOIN tracks ON id = lid
ORDER BY
    sid,
    gap,
    lid;

INSERT INTO cards
SELECT
    sid,
    131,
    jsonb_build_array(count(*), (array_agg(hash ORDER BY n DESC, lid))[1], sum(n))
FROM
    published
    JOIN (
        SELECT
            lid,
            count(DISTINCT (series, event_id)) n
        FROM
            events
        GROUP BY
            lid) a USING (lid)
GROUP BY
    sid;

WITH league AS (
    SELECT
        sid,
        sum(points) points,
        count(*) FILTER (WHERE place = 1) wins,
        count(*) FILTER (WHERE place <= 3) podiums,
        rank() OVER (ORDER BY sum(points) DESC) place,
        row_number() OVER (ORDER BY sum(points) DESC,
            sid) pos
    FROM events
    WHERE series = 3
GROUP BY sid
),
champions AS (
    SELECT
        jsonb_agg(value ORDER BY pos, ord) ranking
    FROM
        league
        CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(sid::text, place, points))
        WITH ORDINALITY x (value, ord)
    WHERE
        pos <= 3
)
INSERT INTO cards
SELECT
    0,
    36,
    ranking || jsonb_build_array(sid::text, wins, podiums, (
            SELECT
                sid::text
            FROM events
            WHERE
                series = 3
                AND place = 1 ORDER BY stamp DESC, sid LIMIT 1))
FROM
    champions
    CROSS JOIN league
WHERE
    pos = 1;

CREATE TEMP TABLE submissions ON COMMIT DROP AS
SELECT
    s.id, s.id_contest, s.authors, s.state, t.id lid, t.hash
FROM
    zc_private.level_submissions s
    JOIN zc_private.level_submission_contest contest ON contest.id = s.id_contest
        AND contest.state = 'frozen'
    LEFT JOIN tracks t ON t.hash = lower(s.level_hash), period
WHERE
    s.date_created >= start_at
    AND s.date_created < finish
    AND s.state = 'selected';

CREATE TEMP TABLE ballots ON COMMIT DROP AS
SELECT
    v.id_contest, v.id_level lid, v.vote_type, p.sid
FROM
    zc_private.level_submission_vote v
    JOIN zc_private.level_submission_contest contest ON contest.id = v.id_contest
        AND contest.state = 'frozen'
    JOIN public.zsl_round z ON z.id = contest.id_zsl_round
    JOIN people p ON p.id = v.id_user, period
WHERE
    v.date_created >= start_at
    AND v.date_created < finish
    AND (
        CASE WHEN vote_type = 1 THEN
            z.zsl_vote_end
        ELSE
            z.cosmetic_vote_end
        END) <= now();

INSERT INTO cards
SELECT
    sid,
    171,
    jsonb_build_array(count(*))
FROM
    ballots
GROUP BY
    sid;

INSERT INTO cards
SELECT
    0,
    37,
    jsonb_build_array(count(DISTINCT id_contest), count(*), (
            SELECT
                count(DISTINCT author)
            FROM submissions, unnest(authors) author), count(*) FILTER (WHERE cardinality(authors) > 1), (
        SELECT
            count(*)
        FROM ballots))
FROM
    submissions;

INSERT INTO cards
SELECT
    p.sid,
    154,
    jsonb_build_array(count(*), count(*) FILTER (WHERE cardinality(authors) > 1), count(*) FILTER (WHERE EXISTS (
        SELECT
        FROM public.zsl_level z WHERE z.id_level = s.lid)), sum(n))
FROM
    submissions s
    JOIN people p ON p.sid::text = ANY (s.authors)
    LEFT JOIN (
        SELECT
            id_contest,
            lid,
            count(*) n
        FROM
            ballots
        GROUP BY
            id_contest,
            lid) b USING (id_contest, lid)
GROUP BY
    p.sid;
