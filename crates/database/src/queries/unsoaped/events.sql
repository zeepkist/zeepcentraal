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
        pos <= 6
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
    jsonb_build_array(sum(bad), sum(low), sum(neutral), sum(good), sum(great))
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
    pos <= 6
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
        published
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

-- Count the complete leaderboard before filtering for recap participants.
CREATE TEMP TABLE events ON COMMIT DROP AS
WITH finishes AS (
    SELECT t.type series, t.id event_id, t.start_at stamp, t.id_level lid, r.rank place,
        r.points, r.time::float8 seconds, t.slug, r.id_user,
        count(*) OVER event AS entrants, min(r.time::float8) OVER event AS fastest
    FROM public.track_tournament t
    JOIN public.track_tournament_result r ON r.id_tournament = t.id
    CROSS JOIN period
    WHERE t.start_at >= period.start_at AND t.start_at < finish AND t.finalized_at IS NOT NULL
    WINDOW event AS (PARTITION BY t.id)
)
SELECT p.sid, series, event_id, stamp, lid, place, points, seconds, slug, entrants, fastest
FROM finishes JOIN people p ON p.id = id_user
UNION ALL
SELECT
    p.sid, 3, t.id, t.event_date, NULL, r.position, r.points, NULL, t.name, NULL, NULL
FROM
    public.zsl_round t
    JOIN public.zsl_round_result r ON r.id_round = t.id
    JOIN people p ON p.id = r.id_user, period
WHERE
    t.event_date >= start_at
    AND t.event_date < finish
    AND r.position > 0;

-- Compare unrounded fractions. A better place wins an exact percentage tie.
WITH ranked AS (
    SELECT e.*, row_number() OVER (
        PARTITION BY sid, series ORDER BY place::numeric / entrants, place, stamp, event_id
    ) AS pos
    FROM events e WHERE series < 3 AND place > 0
)
INSERT INTO cards
SELECT sid, 184, jsonb_agg(item ORDER BY series, pos, ord)
FROM ranked r LEFT JOIN tracks t ON t.id = r.lid
CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(
    series, slug, stamp::date, hash, file_author, place, entrants, seconds, points, fastest))
    WITH ORDINALITY a(item, ord)
WHERE pos <= 3
GROUP BY sid;

-- Select seasons by overlap, then include every available result in each season.
CREATE TEMP TABLE league_rounds ON COMMIT DROP AS
SELECT r.id id_round, r.id_season, s.name season, r.round, r.name, r.event_date,
    count(*) OVER (PARTITION BY s.id) scheduled
FROM public.zsl_season s
JOIN public.zsl_round r ON r.id_season = s.id
CROSS JOIN period
WHERE s.start_date < finish AND s.end_date >= start_at;

CREATE TEMP TABLE league_entries ON COMMIT DROP AS
SELECT r.*, p.sid, p.id id_user, e.position place, e.points AS round_points
FROM league_rounds r
JOIN public.zsl_round_result e ON e.id_round = r.id_round
JOIN people p ON p.id = e.id_user
WHERE e.position > 0;

INSERT INTO cards
SELECT 0, 35, jsonb_build_array(count(DISTINCT id_round), count(DISTINCT sid), count(*), max(entrants))
FROM (
    SELECT id_round, sid, count(*) OVER (PARTITION BY id_round) entrants
    FROM league_entries
) rounds
HAVING count(*) > 0;

INSERT INTO cards WITH played AS (
    SELECT sid, lid FROM events WHERE lid IS NOT NULL
    UNION
    SELECT p.sid, l.id_level
    FROM public.zsl_level l
    JOIN public.zsl_round z ON z.id = l.id_round
    JOIN public.zsl_level_result r ON r.id_level = l.id
    JOIN people p ON p.id = r.id_user
    CROSS JOIN period
    WHERE r.position > 0 AND z.event_date >= start_at AND z.event_date < finish
)
SELECT
    sid,
    151,
    jsonb_build_array(count(place), count(*) FILTER (WHERE place = 1), count(*) FILTER (WHERE place <= 3), coalesce(levels, 0))
FROM
    events
    FULL JOIN (SELECT sid, count(lid) levels FROM played WHERE lid IS NOT NULL GROUP BY sid) counts USING (sid)
GROUP BY
    sid, levels;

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

-- ZSL round points have no time. Compare the two official finishers on each played level.
CREATE TEMP TABLE league_levels ON COMMIT DROP AS
SELECT z.id, z.id_level lid, r.id_round, r.id_season, r.name, r.round
FROM league_rounds r
JOIN public.zsl_level z USING (id_round)
WHERE EXISTS (SELECT FROM league_entries e WHERE e.id_round = r.id_round)
    AND EXISTS (SELECT FROM public.zsl_level_result l WHERE l.id_level = z.id AND l.position > 0);

CREATE TEMP TABLE margins ON COMMIT DROP AS
WITH finishes AS (
    SELECT series, event_id, lid, slug, sid, place, seconds
    FROM events
    WHERE series < 3 AND place IN (1, 2) AND seconds > 0
    UNION ALL
    SELECT 3, l.id, l.lid, l.name, p.sid, r.position, r.time::float8
    FROM league_levels l
    JOIN public.zsl_level_result r ON r.id_level = l.id
    JOIN people p ON p.id = r.id_user
    JOIN league_rounds t ON t.id_round = l.id_round
    CROSS JOIN period
    WHERE r.position IN (1, 2) AND r.time > 0
        AND t.event_date >= start_at AND t.event_date < finish
)
SELECT DISTINCT ON (w.series, w.event_id)
    w.series, w.event_id, w.sid, r.sid runner, w.slug, w.lid,
    (r.seconds - w.seconds) * 1000 gap
FROM finishes w JOIN finishes r USING (series, event_id)
WHERE w.place = 1 AND r.place = 2 AND r.seconds >= w.seconds
ORDER BY w.series, w.event_id, w.sid, r.sid;

INSERT INTO cards
SELECT 0, code, jsonb_agg(item ORDER BY pos, ord)
FROM (
    SELECT m.*, t.hash,
        row_number() OVER (ORDER BY gap, series, event_id) closest,
        row_number() OVER (ORDER BY gap DESC, series, event_id) largest
    FROM margins m JOIN tracks t ON t.id = m.lid
    WHERE t.name IS NOT NULL
) ranked
CROSS JOIN LATERAL (VALUES (174, closest), (175, largest)) v(code, pos)
CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(hash, series, slug, gap, sid::text, runner::text))
    WITH ORDINALITY a(item, ord)
WHERE pos <= 6
GROUP BY code;

INSERT INTO cards SELECT DISTINCT ON (sid)
    sid,
    159,
    jsonb_build_array(gap, slug, hash)
FROM
    margins
    JOIN tracks ON id = lid
WHERE series < 3
ORDER BY
    sid,
    gap,
    lid, series, event_id;


-- Official points account for season scoring rules. Never sum raw round points.
CREATE TEMP TABLE league_standings ON COMMIT DROP AS
WITH results AS (
    SELECT id_season, season, scheduled, sid, id_user, count(*) rounds,
        min(place) best, round(avg(place), 2) average,
        count(*) FILTER (WHERE place = 1) wins,
        count(*) FILTER (WHERE place <= 3) podiums
    FROM league_entries
    GROUP BY id_season, season, scheduled, sid, id_user
)
SELECT r.*, s.position place, s.points,
    row_number() OVER (PARTITION BY r.id_season ORDER BY s.position, r.sid) pos
FROM results r LEFT JOIN public.zsl_season_result s USING (id_season, id_user);

INSERT INTO cards
SELECT 0, 176, jsonb_agg(item ORDER BY id_season, pos, ord)
FROM league_standings
CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(id_season, sid::text, place, points, wins, podiums))
    WITH ORDINALITY a(item, ord)
WHERE pos <= 3 AND place > 0
HAVING count(*) > 0;

INSERT INTO cards
SELECT 0, 177, jsonb_agg(item ORDER BY stamp, id_round, ord)
FROM (
    SELECT e.id_season, e.season, e.id_round, e.round, e.name, e.event_date stamp,
        (SELECT count(*) FROM league_levels l WHERE l.id_round = e.id_round) levels,
        count(*) entrants, min(e.sid) FILTER (WHERE e.place = 1) winner
    FROM league_entries e
    GROUP BY e.id_season, e.season, e.id_round, e.round, e.name, e.event_date
) rounds
CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(id_season, season, round, name, levels, entrants, winner::text))
    WITH ORDINALITY a(item, ord)
HAVING count(*) > 0;

INSERT INTO cards
SELECT 0, 180, jsonb_agg(item ORDER BY id_season, ord)
FROM (SELECT DISTINCT id_season, scheduled FROM league_entries) seasons
CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(id_season, scheduled))
    WITH ORDINALITY a(item, ord)
HAVING count(*) > 0;

-- Credit all selected co-authors. Older rounds only have Workshop attribution.
INSERT INTO cards
WITH credits AS (
    SELECT DISTINCT l.id_season, l.id, p.sid
    FROM league_levels l JOIN tracks t ON t.id = l.lid
    LEFT JOIN zc_private.level_submission_contest c ON c.id_zsl_round = l.id_round AND c.state = 'frozen'
    LEFT JOIN zc_private.level_submissions a ON a.id_contest = c.id AND a.state = 'selected'
        AND lower(a.level_hash) = t.hash
    JOIN people p ON p.sid::text = ANY(CASE WHEN cardinality(a.authors) > 0 THEN a.authors ELSE ARRAY[t.author_id::text] END)
), creators AS (
    SELECT id_season, sid, count(*) picks,
        rank() OVER (PARTITION BY id_season ORDER BY count(*) DESC) place,
        row_number() OVER (PARTITION BY id_season ORDER BY count(*) DESC, sid) pos
    FROM credits GROUP BY id_season, sid
)
SELECT 0, 178, jsonb_agg(item ORDER BY id_season, pos, ord)
FROM creators
CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(id_season, sid::text, place, picks))
    WITH ORDINALITY a(item, ord)
WHERE pos <= 3
HAVING count(*) > 0;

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

-- Selections count even without a recorded finish. Credit selected ZSL co-authors too.
WITH selections AS (
    SELECT t.id_level lid, NULL::int zsl_round, t.start_at stamp,
        CASE t.type WHEN 0 THEN '/totw/' WHEN 1 THEN '/totm/' WHEN 2 THEN '/totd/' END || t.slug result_path
    FROM public.track_tournament t CROSS JOIN period
    WHERE t.type IN (0, 1, 2) AND t.start_at >= period.start_at AND t.start_at < finish
    UNION ALL
    SELECT l.id_level, z.id, z.event_date,
        format('/super-league/season-%s/round-%s/level-%s', z.id_season, z.round, l.id)
    FROM public.zsl_level l JOIN public.zsl_round z ON z.id = l.id_round CROSS JOIN period
    WHERE z.event_date >= start_at AND z.event_date < finish
), credits AS (
    SELECT sid, lid, stamp, result_path FROM first_publications JOIN selections USING (lid)
    WHERE active
    UNION
    SELECT p.sid, e.lid, e.stamp, e.result_path
    FROM selections e JOIN tracks t ON t.id = e.lid
    JOIN zc_private.level_submission_contest c ON c.id_zsl_round = e.zsl_round AND c.state = 'frozen'
    JOIN zc_private.level_submissions s ON s.id_contest = c.id AND s.state = 'selected'
        AND lower(s.level_hash) = t.hash
    JOIN people p ON p.sid::text = ANY(s.authors)
), appearances AS (
    SELECT sid, lid, count(*) n, string_agg(result_path, ',' ORDER BY stamp DESC, result_path) competitions
    FROM credits GROUP BY sid, lid
), ranked AS (
    SELECT sid, hash, competitions, coalesce(racers, 0) racers,
        count(*) OVER (PARTITION BY sid) total, sum(n) OVER (PARTITION BY sid) appearances,
        row_number() OVER (PARTITION BY sid ORDER BY racers DESC NULLS LAST, n DESC, lid) pos
    FROM appearances JOIN tracks ON id = lid LEFT JOIN plays USING (lid)
    WHERE name IS NOT NULL
)
INSERT INTO cards
SELECT sid, 131, jsonb_build_array(total, appearances) || jsonb_agg(item ORDER BY pos, ord)
FROM ranked
CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(hash, racers, competitions))
    WITH ORDINALITY x(item, ord)
WHERE pos <= 6 GROUP BY sid, total, appearances;
