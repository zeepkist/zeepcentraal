CREATE TEMP TABLE standings ON COMMIT DROP AS
SELECT
    *, round(100.0 * place / count(*) OVER (PARTITION BY code), 5) percentile
FROM (
    SELECT
        OWNER, code, round(score, 6) score, rank() OVER (PARTITION BY code ORDER BY CASE WHEN code = 67 THEN
                - score
            ELSE
                score
            END DESC) place
    FROM scores
WHERE score > 0) ranked;

INSERT INTO cards
SELECT
    OWNER,
    - code,
    jsonb_build_array(score, percentile, place)
FROM
    standings;

INSERT INTO cards
SELECT
    0,
    code,
    jsonb_agg(item ORDER BY pos, ord)
FROM (
    SELECT
        *,
        row_number() OVER (PARTITION BY code ORDER BY place, OWNER) pos
    FROM standings) a
    CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(OWNER::text, place, score))
    WITH ORDINALITY x (item, ord)
WHERE
    pos <= 3
GROUP BY
    code;

INSERT INTO cards
SELECT
    0,
    18,
    data
FROM
    cards
WHERE
    OWNER = 0
    AND code = 50;

INSERT INTO cards
SELECT
    t.owner,
    17,
    jsonb_build_array(e, x, percentile)
FROM
    tiers t
    LEFT JOIN standings s ON t.owner = s.owner
        AND code = 49
WHERE
    t.owner > 0;

INSERT INTO cards
SELECT
    OWNER,
    122,
    jsonb_build_array(score, percentile, place)
FROM
    standings
WHERE
    code = 53;

CREATE TEMP TABLE winners ON COMMIT DROP AS
SELECT
    OWNER, count(*) FILTER (WHERE place = 1) wins, count(*) FILTER (WHERE place = 2) AS second, count(*) FILTER (WHERE place = 3) third, min(percentile) best
FROM
    standings
GROUP BY
    OWNER;

INSERT INTO cards
SELECT
    0,
    82,
    jsonb_agg(item ORDER BY pos, ord) || jsonb_build_array((
        SELECT
            count(DISTINCT CASE WHEN code <= 52 THEN
                    1
                WHEN code <= 64 THEN
                    2
                WHEN code <= 75 THEN
                    3
                ELSE
                    4
                END)
        FROM standings), (
        SELECT
            count(DISTINCT code)
        FROM standings))
FROM (
    SELECT
        *,
        row_number() OVER (ORDER BY wins DESC, OWNER) pos,
        rank() OVER (ORDER BY wins DESC) place
    FROM winners
WHERE wins > 0) a
    CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(OWNER::text, place, wins))
    WITH ORDINALITY x (item, ord)
WHERE
    pos <= 3
HAVING
    count(*) > 0;

INSERT INTO cards
SELECT
    0,
    87,
    data || jsonb_build_array((
        SELECT
            count(DISTINCT code)
        FROM standings))
FROM
    cards
WHERE
    OWNER = 0
    AND code = 1;

INSERT INTO cards
SELECT
    t.owner,
    169,
    jsonb_build_array(levels, n, coalesce(x, 0), wins, best)
FROM
    totals t
    LEFT JOIN tiers USING (OWNER)
    LEFT JOIN winners USING (OWNER)
WHERE
    t.owner > 0;

INSERT INTO cards
SELECT
    OWNER,
    168,
    jsonb_build_array(hours / nullif ((
            SELECT
                percentile_cont(0.5) WITHIN GROUP (ORDER BY hours)
            FROM totals
            WHERE
                OWNER > 0), 0), blocks / nullif ((
            SELECT
                avg(blocks)
            FROM builds
            WHERE
                OWNER > 0), 0), levels / nullif ((
            SELECT
                percentile_cont(0.5) WITHIN GROUP (ORDER BY levels)
            FROM totals
        WHERE
            OWNER > 0), 0))
FROM
    totals
    LEFT JOIN builds USING (OWNER)
WHERE
    OWNER > 0;

CREATE TEMP TABLE ranked_levels ON COMMIT DROP AS
SELECT hash, racers, records, name, file_author, file_uid, workshop_id,
    row_number() OVER (ORDER BY racers DESC, lid) pos
FROM plays JOIN tracks ON id = lid
WHERE name IS NOT NULL AND adventure IS NOT TRUE
ORDER BY racers DESC, lid LIMIT 6;

INSERT INTO cards
SELECT 0, 83, jsonb_agg(item ORDER BY pos, ord) ||
    coalesce((SELECT jsonb_agg(workshop_id ORDER BY series, pos) FROM featured), '[]'::jsonb)
FROM ranked_levels
CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(hash, racers, records))
    WITH ORDINALITY x (item, ord)
HAVING count(*) > 0;

-- Resolve only entities actually shown. Keep all intermediate data transaction-local.
CREATE TEMP TABLE names (
    key text PRIMARY KEY,
    name text,
    image text
) ON COMMIT DROP;

INSERT INTO names
SELECT
    sid::text,
    name,
    NULL
FROM
    people;

INSERT INTO names SELECT DISTINCT ON (hash)
    hash,
    name,
    image_url
FROM
    tracks
WHERE
    name IS NOT NULL
ORDER BY
    HASH,
    id
ON CONFLICT
    DO NOTHING;

-- Ensure players without runs also get a finish sheet.
INSERT INTO cards SELECT DISTINCT
    OWNER,
    169,
    jsonb_build_array(NULL, NULL, NULL, wins, best)
FROM
    cards
    LEFT JOIN winners USING (OWNER)
WHERE
    OWNER > 0
ON CONFLICT
    DO NOTHING;

-- A result outside the recap year alone does not qualify a player.
INSERT INTO cards
SELECT sid, 179, jsonb_agg(item ORDER BY id_season, ord)
FROM league_standings
JOIN (SELECT id_season, count(DISTINCT id_round) played FROM league_entries GROUP BY id_season) seasons USING (id_season)
CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(
    id_season, season, played, scheduled, rounds, points, place, best, average, wins, podiums))
    WITH ORDINALITY a(item, ord)
WHERE EXISTS (SELECT FROM cards WHERE owner = sid AND code = 169)
GROUP BY sid;

INSERT INTO cards
SELECT e.sid, 181, jsonb_agg(item ORDER BY e.event_date, e.id_round, ord)
FROM league_entries e
JOIN cards c ON c.owner = e.sid AND c.code = 179
LEFT JOIN (
    SELECT l.id_round, lr.id_user, count(*) AS played
    FROM league_levels l
    JOIN public.zsl_level_result lr ON lr.id_level = l.id
    WHERE lr.position > 0
    GROUP BY l.id_round, lr.id_user
) results USING (id_round, id_user)
CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(
    e.id_season, e.round, e.name, e.place, e.round_points, results.played))
    WITH ORDINALITY a(item, ord)
GROUP BY e.sid;

-- Card 169 exists once for every generated player, including players without runs.
UPDATE cards SET data = jsonb_set(data, '{1}', (
    SELECT to_jsonb(count(*)) FROM cards WHERE owner > 0 AND code = 169
)) WHERE owner = 0 AND code IN (1, 87);

-- Historical recaps need not have been saved. Keep the latest qualifying activity
-- per player to distinguish returning players from last year's active population.
INSERT INTO cards
WITH activity(sid, stamp) AS (
    SELECT p.sid, max(r.date_created)
    FROM public.record r JOIN people p ON p.id = r.id_user
    JOIN tracks t ON t.id = r.id_level CROSS JOIN period
    WHERE r.record_eligible AND r.date_created < start_at GROUP BY p.sid
    UNION ALL
    SELECT sid, created_at FROM upload_levels
    UNION ALL
    SELECT sid, published_at FROM first_publications WHERE active
    UNION ALL
    SELECT p.sid, v.date_created FROM public.vote v
    JOIN people p ON p.id = v.id_user JOIN tracks t ON t.id = v.id_level
    UNION ALL
    SELECT p.sid, f.date_created FROM public.favourite f
    JOIN people p ON p.id = f.id_user JOIN tracks t ON t.id = f.id_level
    UNION ALL
    SELECT p.sid, t.start_at FROM public.track_tournament t
    JOIN public.track_tournament_result r ON r.id_tournament = t.id
    JOIN people p ON p.id = r.id_user JOIN public.level l ON l.id = t.id_level
    -- Provisional season standings also qualify players before event finalization.
    WHERE t.finalized_at IS NOT NULL OR (l.publicly_visible AND r.points > 0 AND t.start_at <= now())
    UNION ALL
    SELECT p.sid, z.event_date FROM public.zsl_round z
    JOIN public.zsl_round_result r ON r.id_round = z.id
    JOIN people p ON p.id = r.id_user WHERE r.position > 0
    UNION ALL
    SELECT p.sid, s.date_created FROM zc_private.level_submissions s
    JOIN zc_private.level_submission_contest c ON c.id = s.id_contest
    CROSS JOIN LATERAL unnest(s.authors) author
    JOIN people p ON p.sid::text = author
    WHERE c.state = 'frozen' AND s.state = 'selected'
    UNION ALL
    SELECT p.sid, v.date_created FROM zc_private.level_submission_vote v
    JOIN zc_private.level_submission_contest c ON c.id = v.id_contest
    JOIN public.zsl_round z ON z.id = c.id_zsl_round
    JOIN people p ON p.id = v.id_user
    WHERE c.state = 'frozen'
        AND (CASE WHEN vote_type = 1 THEN z.zsl_vote_end ELSE z.cosmetic_vote_end END) <= now()
), prior AS (
    SELECT sid, max(stamp) last_active FROM activity CROSS JOIN period
    WHERE stamp < start_at GROUP BY sid
), previous AS (
    SELECT count(*) n FROM prior CROSS JOIN period
    WHERE last_active >= start_at - interval '1 year'
)
SELECT 0, 2, jsonb_build_array(count(*) - count(sid), count(sid),
    100.0 * (count(*) - n) / nullif(n, 0))
FROM cards LEFT JOIN prior ON owner = sid CROSS JOIN previous
WHERE owner > 0 AND code = 169
GROUP BY n;

-- Keep positional zeroes only where another slot needs them.
CREATE TEMP TABLE documents ON COMMIT DROP AS
SELECT
    OWNER, jsonb_object_agg(code, data) stats
FROM
    cards
WHERE
    OWNER = 0
    OR code = 169
    OR EXISTS (
        SELECT
        FROM
            jsonb_array_elements(data) item
        WHERE
            item NOT IN ('0'::jsonb, 'null'::jsonb))
GROUP BY
    OWNER;

CREATE UNIQUE INDEX ON documents (OWNER);

ANALYZE documents;
