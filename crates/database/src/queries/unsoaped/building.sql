-- Keep mixed uploads in the monthly and historical totals only when they
-- contain at least one original level.
CREATE TEMP TABLE creator_uploads ON COMMIT DROP AS
SELECT workshop_id, author_id, created_at
FROM public.workshop_item
WHERE publicly_visible AND (author_id <> 76561198041027402 OR workshop_id IN (
    SELECT workshop_id FROM workshop_levels
)) AND (author_id <> 76561198031919228 OR workshop_id IN (
    SELECT workshop_id FROM akane_items WHERE original AND active
));

CREATE TEMP TABLE releases ON COMMIT DROP AS SELECT DISTINCT ON (w.workshop_id, t.id)
    w.author_id sid, w.created_at, w.workshop_id, t.id lid, t.hash, m.amount_blocks blocks, m.amount_checkpoints cp
FROM
    creator_uploads w
    JOIN people p ON p.sid = w.author_id
    JOIN public.level_item i USING (workshop_id)
    JOIN tracks t ON t.id = i.id_level
    LEFT JOIN public.level_metadata m ON m.id_level = t.id
        AND m.publicly_visible
    CROSS JOIN period
WHERE
    w.created_at >= start_at
    AND w.created_at < finish
    AND (w.author_id <> 76561198041027402 OR (w.workshop_id, t.id) IN (SELECT * FROM workshop_levels))
    AND NOT EXISTS (
        SELECT FROM akane_items a
        WHERE a.workshop_id = w.workshop_id AND a.id_level = t.id AND NOT a.original
    )
    AND i.publicly_visible
    AND NOT i.deleted
ORDER BY
    w.workshop_id, t.id, i.updated_at DESC, i.id, m.id DESC;

CREATE TEMP TABLE builds ON COMMIT DROP AS
WITH uploads AS (
    SELECT coalesce(sid, 0) owner, count(DISTINCT workshop_id) uploads, count(DISTINCT sid) creators
    FROM releases
    GROUP BY GROUPING SETS ((sid), ())
), levels AS (
    SELECT coalesce(sid, 0) owner, lid, hash, blocks, cp
    FROM releases
    GROUP BY GROUPING SETS ((sid, lid, hash, blocks, cp), (lid, hash, blocks, cp))
)
SELECT owner, uploads, creators, sum(blocks) blocks, avg(blocks) mean, percentile_cont(0.5) WITHIN GROUP (ORDER BY blocks) median, max(blocks) biggest, min(blocks) smallest, (array_agg(hash ORDER BY blocks DESC NULLS LAST, lid))[1] large, (array_agg(hash ORDER BY blocks, lid))[1] small, sum(cp) checkpoints, avg(cp) average
FROM uploads LEFT JOIN levels USING (owner)
GROUP BY owner, uploads, creators;

INSERT INTO cards
SELECT
    0,
    1,
    jsonb_build_array(n, racers, levels, uploads)
FROM
    totals
    JOIN builds USING (OWNER)
WHERE
    OWNER = 0;

INSERT INTO cards
SELECT
    0,
    21,
    jsonb_build_array(uploads, creators, (
            SELECT
                count(DISTINCT sid)
            FROM releases r, period
            WHERE
                NOT EXISTS (
                    SELECT
                    FROM creator_uploads w
                    WHERE
                        w.author_id = r.sid
                        AND w.created_at < start_at)))
FROM
    builds
WHERE
    OWNER = 0;

INSERT INTO cards
SELECT
    OWNER,
    25,
    jsonb_build_array(blocks, mean, median)
FROM
    builds;

INSERT INTO cards
SELECT
    0,
    27,
    jsonb_build_array(large, biggest) || coalesce((
        SELECT jsonb_build_array(hash, blocks)
        FROM releases
        WHERE blocks >= 2
        ORDER BY blocks, lid
        LIMIT 1
    ), '[]'::jsonb)
FROM
    builds
WHERE
    OWNER = 0
    AND biggest > 0;

INSERT INTO cards
SELECT
    0,
    33,
    jsonb_build_array(checkpoints, average) || coalesce((
        SELECT
            jsonb_agg(value ORDER BY cp DESC, lid, ord)
        FROM (
            SELECT DISTINCT lid, hash, cp
            FROM releases
            WHERE cp > 0 ORDER BY cp DESC, lid LIMIT 6) x
    CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(hash, cp))
    WITH ORDINALITY y (value, ord)), '[]')
    FROM
        builds
    WHERE
        OWNER = 0;

INSERT INTO cards
SELECT
    b.owner,
    c,
    d
FROM
    builds b
    JOIN builds g ON g.owner = 0
    CROSS JOIN LATERAL (
        VALUES (134, jsonb_build_array(b.mean, b.median, g.mean, g.median)),
            (135, jsonb_build_array(b.large, b.biggest)),
            (136, jsonb_build_array(b.small, b.smallest)),
            (144, jsonb_build_array(b.checkpoints, b.average))) v (c, d)
WHERE
    b.owner > 0
    AND b.blocks > 0;

INSERT INTO scores
SELECT
    OWNER,
    c,
    s
FROM
    builds
    CROSS JOIN LATERAL (
        VALUES (65, uploads),
            (66, blocks),
            (68, biggest)) v (c, s)
WHERE
    OWNER > 0;

-- A pack can publish several levels. Re-uploads never reset a level's publication date.
CREATE TEMP TABLE first_publications ON COMMIT DROP AS
SELECT w.author_id sid, i.id_level lid,
    -- First observation dates additions to existing packs independently of later edits.
    min(first_seen) published_at,
    bool_or(i.publicly_visible AND NOT i.deleted AND t.id IS NOT NULL) active
FROM public.workshop_item w
JOIN public.level_item i USING (workshop_id)
LEFT JOIN tracks t ON t.id = i.id_level
JOIN people p ON p.sid = w.author_id
CROSS JOIN LATERAL (SELECT greatest(w.created_at, i.created_at, i.date_created) first_seen) dates
CROSS JOIN period
-- Deletion clears item visibility. Retain dates from public Workshop uploads only.
WHERE first_seen < finish AND w.publicly_visible AND (i.publicly_visible OR i.deleted)
    AND (w.author_id <> 76561198041027402 OR (w.workshop_id, i.id_level) IN (SELECT * FROM workshop_levels))
    AND NOT EXISTS (
        SELECT FROM akane_items a
        WHERE a.workshop_id = w.workshop_id AND a.id_level = i.id_level AND NOT a.original
    )
GROUP BY w.author_id, i.id_level;

INSERT INTO cards WITH months AS (
    SELECT sid, extract(month FROM published_at) m, count(*) n
    FROM first_publications, period
    WHERE active AND published_at >= start_at
    GROUP BY sid, m
),
prior AS (
    SELECT sid, count(*) n
    FROM first_publications, period
    WHERE published_at >= start_at - interval '1 year' AND published_at < start_at
    GROUP BY sid
)
SELECT b.owner, 128,
    jsonb_agg(coalesce(months.n, 0) ORDER BY k) || jsonb_build_array(prior.n)
FROM (SELECT owner FROM builds UNION SELECT sid FROM months) b
CROSS JOIN generate_series(1, 12) k
LEFT JOIN months ON months.sid = b.owner AND k = months.m
LEFT JOIN prior ON prior.sid = b.owner
WHERE b.owner > 0
GROUP BY b.owner, prior.n;

CREATE TEMP TABLE plays ON COMMIT DROP AS
SELECT
    lid, count(*) records, count(DISTINCT sid) racers, count(*) FILTER (WHERE pb) pbs, sum(seconds) / 3600 hours
FROM
    runs
GROUP BY
    lid;

CREATE TEMP TABLE published ON COMMIT DROP AS
SELECT sid, lid, hash, min(blocks) blocks
FROM releases
GROUP BY sid, lid, hash;

INSERT INTO cards
SELECT
    sid,
    124,
    jsonb_build_array(count(*) FILTER (WHERE published_at >= start_at), sum(pbs), sum(records))
FROM
    first_publications
    LEFT JOIN published USING (sid, lid)
    LEFT JOIN plays USING (lid)
    CROSS JOIN period
WHERE active AND (published_at >= start_at OR published.hash IS NOT NULL)
GROUP BY
    sid;

INSERT INTO cards
SELECT
    p.sid,
    129,
    jsonb_build_array(count(*), sum(seconds) / 3600, sum(distance::float8) FILTER (WHERE r.sid <> p.sid) / 1000)
FROM
    published p
    JOIN runs r USING (lid)
    LEFT JOIN public.record_statistic ON id_record = r.id
GROUP BY
    p.sid;

INSERT INTO cards
SELECT 0, 24, jsonb_agg(item ORDER BY racers DESC, sid, ord)
FROM (
    SELECT p.sid, count(DISTINCT r.sid) racers, count(*) records, sum(seconds) / 3600 hours
    FROM published p JOIN runs r USING (lid)
    GROUP BY p.sid
    ORDER BY racers DESC, p.sid
    LIMIT 6
) creators
CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(sid::text, racers, records, hours))
    WITH ORDINALITY a (item, ord)
HAVING count(*) > 0;

INSERT INTO cards SELECT DISTINCT ON (r.sid)
    r.sid,
    98,
    jsonb_build_array(author_id::text, count(DISTINCT lid), count(*))
FROM
    runs r
    JOIN tracks ON tracks.id = lid
WHERE
    author_id IS NOT NULL
GROUP BY
    r.sid,
    author_id
ORDER BY
    r.sid,
    count(*) DESC,
    author_id;

INSERT INTO cards
SELECT
    OWNER,
    c,
    jsonb_agg(value ORDER BY pos, ord)
FROM (
    SELECT
        *,
        row_number() OVER (PARTITION BY OWNER, c ORDER BY score DESC, lid) pos
    FROM (
    SELECT
        sid OWNER,
        c,
        lid,
        hash,
        score
    FROM published
    JOIN plays USING (lid)
    CROSS JOIN LATERAL (
    VALUES (125, records),
    (127, racers)) v (c, score)
UNION ALL
SELECT
    0,
    22,
    lid,
    hash,
    racers
FROM plays
JOIN tracks ON id = lid
WHERE name IS NOT NULL AND adventure IS NOT TRUE) a) b
    CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(hash, score))
    WITH ORDINALITY x (value, ord)
WHERE
    pos <= 6
GROUP BY
    OWNER,
    c;

-- Expand each level separately inside PostgreSQL. Keep counts only.
CREATE TEMP TABLE pieces ON COMMIT DROP AS
SELECT
    r.lid, part.*
FROM ( SELECT DISTINCT
        lid
    FROM
        releases) r
    JOIN LATERAL (
        SELECT
            blocks
        FROM
            public.level_metadata
        WHERE
            id_level = r.lid
            AND publicly_visible
        ORDER BY
            id DESC
        LIMIT 1) m ON TRUE
    CROSS JOIN LATERAL (
        SELECT
            coalesce(b ->> 'Id', b ->> 'i')::int block, paint, count(*) uses, count(*) FILTER (WHERE paint IS NULL) placements
        FROM
            jsonb_array_elements(m.blocks) b
            CROSS JOIN LATERAL (
                SELECT DISTINCT
                    paint
                FROM (
                    SELECT
                        value::int paint
                    FROM
                        jsonb_array_elements_text(CASE WHEN jsonb_typeof(b -> 'Paints') = 'array' THEN b -> 'Paints' ELSE '[]' END)
                    WHERE
                        value ~ '^[0-9]+$' AND pg_input_is_valid(value, 'integer')
                    UNION ALL
                    SELECT
                        value::int
                    FROM
                        jsonb_each_text(CASE WHEN jsonb_typeof(b #> '{d,n}') = 'object' THEN b #> '{d,n}' ELSE '{}' END)
                    WHERE
                        key ~ '^p[0-9]+$'
                        AND value ~ '^[0-9]+$' AND pg_input_is_valid(value, 'integer')
                    UNION ALL
                    SELECT
                        NULL::int) x) paints
            WHERE
                coalesce(b ->> 'Id', b ->> 'i') ~ '^[0-9]+$'
                AND pg_input_is_valid(coalesce(b ->> 'Id', b ->> 'i'), 'integer')
            GROUP BY
                block, paint) part;

-- Community counts each level once; each creator counts their own levels once.
CREATE TEMP TABLE piece_owners ON COMMIT DROP AS
SELECT 0::bigint AS owner, lid FROM (SELECT DISTINCT lid FROM published) levels
UNION ALL
SELECT sid AS owner, lid FROM published;

CREATE TEMP TABLE tools ON COMMIT DROP AS
SELECT
    owner, block, sum(placements) n
FROM
    piece_owners
    JOIN pieces USING (lid)
GROUP BY
    owner, block;

INSERT INTO scores
SELECT
    OWNER,
    69,
    count(*)
FROM
    tools
WHERE
    OWNER <> 0
GROUP BY
    OWNER;

INSERT INTO cards
SELECT
    OWNER,
    138,
    jsonb_build_array(count(*))
FROM
    tools
WHERE
    OWNER <> 0
GROUP BY
    OWNER;

INSERT INTO cards
SELECT
    OWNER,
    CASE WHEN OWNER = 0 THEN
        26
    ELSE
        133
    END,
    jsonb_agg(value ORDER BY pos, ord)
FROM (
    SELECT
        *,
        row_number() OVER (PARTITION BY OWNER ORDER BY n DESC, block) pos
    FROM tools) a
    CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(block, pos, n))
    WITH ORDINALITY x (value, ord)
WHERE
    pos <= 6
GROUP BY
    OWNER;

INSERT INTO cards WITH totals AS (
    SELECT owner, sum(n) blocks FROM tools GROUP BY owner
) SELECT DISTINCT ON (t.owner)
    t.owner,
    137,
    jsonb_build_array('b' || t.block, t.n, t.n * g.blocks / nullif (b.blocks * u.n, 0))
FROM
    tools t
    JOIN totals b USING (OWNER)
    JOIN tools u ON u.owner = 0
        AND u.block = t.block
    JOIN totals g ON g.owner = 0
WHERE
    t.owner > 0
ORDER BY
    t.owner,
    t.n DESC,
    t.block;

INSERT INTO cards
SELECT
    0,
    29,
    jsonb_build_array('b' || (array_agg(block ORDER BY n, block))[1], NULL, count(*) FILTER (WHERE n = 1))
FROM
    tools
WHERE
    OWNER = 0;

CREATE TEMP TABLE variety ON COMMIT DROP AS
SELECT
    lid, count(DISTINCT block) types, count(DISTINCT paint) paints
FROM
    pieces
GROUP BY
    lid;

INSERT INTO cards SELECT DISTINCT ON (sid)
    sid,
    142,
    jsonb_build_array(hash, types, paints)
FROM
    published
    JOIN variety USING (lid)
ORDER BY
    sid,
    types DESC,
    paints DESC,
    lid;

INSERT INTO cards
SELECT
    0,
    32,
    jsonb_build_array(avg(types), avg(paints), NULL, (array_agg(hash ORDER BY types DESC, lid))[1])
FROM
    variety
    JOIN tracks ON tracks.id = variety.lid;

INSERT INTO scores
SELECT
    sid,
    70,
    max(paints)
FROM
    published
    JOIN variety USING (lid)
GROUP BY
    sid;

INSERT INTO scores
SELECT
    sid,
    71,
    count(DISTINCT paint)
FROM
    published
    JOIN pieces USING (lid)
GROUP BY
    sid;

INSERT INTO cards SELECT DISTINCT ON (sid)
    sid,
    139,
    jsonb_build_array('p' || paint, 100 * sum(uses) / sum(sum(uses)) OVER (PARTITION BY sid))
FROM
    published
    JOIN pieces USING (lid)
WHERE
    paint IS NOT NULL
GROUP BY
    sid,
    paint
ORDER BY
    sid,
    sum(uses) DESC,
    paint;

INSERT INTO cards SELECT DISTINCT ON (sid)
    sid,
    141,
    jsonb_build_array('b' || block || 'p' || paint, sum(uses))
FROM
    published
    JOIN pieces USING (lid)
WHERE
    paint IS NOT NULL
GROUP BY
    sid,
    block,
    paint
ORDER BY
    sid,
    sum(uses) DESC,
    block,
    paint;
