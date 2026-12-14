-- Owner zero denotes the community. Steam IDs never pass through JS numbers.
CREATE TEMP TABLE cards (
    OWNER bigint,
    code int,
    data jsonb,
    PRIMARY KEY (OWNER, code)
) ON COMMIT DROP;

CREATE TEMP TABLE scores (
    OWNER bigint,
    code int,
    score numeric
) ON COMMIT DROP;

CREATE TEMP TABLE people ON COMMIT DROP AS
SELECT
    id, steam_id sid, coalesce(nullif (steam_name, ''), steam_id::text)
    name
FROM
    public."user"
WHERE
    NOT banned
    AND steam_id BETWEEN 10000000000000000 AND 99999999999999999;

CREATE UNIQUE INDEX ON people (sid);

-- Akane publishes ZSL round packs. Credit original uploads across all years,
-- and never credit the round pack itself, even if the original is missing.
CREATE TEMP TABLE akane_items ON COMMIT DROP AS
SELECT DISTINCT w.workshop_id, i.id_level, i.publicly_visible AND NOT i.deleted AS active,
    NOT EXISTS (SELECT FROM public.zsl_round r WHERE r.workshop_id = w.workshop_id)
    AND NOT EXISTS (
        SELECT FROM public.level_item other
        JOIN public.workshop_item publisher USING (workshop_id)
        WHERE other.id_level = i.id_level AND publisher.author_id <> w.author_id
            AND publisher.publicly_visible
            AND (publisher.created_at, publisher.workshop_id) < (w.created_at, w.workshop_id)
    ) AS original
FROM public.workshop_item w
JOIN public.level_item i USING (workshop_id)
WHERE w.author_id = 76561198031919228
    AND (i.publicly_visible OR i.deleted);

-- The Adventure publisher also creates Workshop levels. Only credit those uploads.
CREATE TEMP TABLE workshop_levels ON COMMIT DROP AS
SELECT DISTINCT w.workshop_id, i.id_level
FROM public.workshop_item w
JOIN public.level_item i USING (workshop_id)
JOIN public.level l ON l.id = i.id_level
WHERE w.author_id = 76561198041027402 AND w.workshop_id > 0 AND l.adventure IS NOT TRUE;

CREATE TEMP TABLE tracks ON COMMIT DROP AS SELECT DISTINCT ON (l.id)
    l.id, lower(l.xx_hash)
    hash, l.adventure, i.name, i.image_url,
    CASE WHEN a.original IS FALSE AND i.author_id = 76561198031919228 THEN NULL
        WHEN i.author_id = 76561198041027402 AND (i.workshop_id, l.id) NOT IN (SELECT * FROM workshop_levels) THEN NULL
        ELSE i.author_id END author_id,
    i.validation_time_bronze bronze, i.validation_time_silver silver, i.validation_time_gold gold, i.validation_time_author author, i.validation_time_expert expert, i.validation_time_apex apex, i.workshop_id, i.file_uid, i.file_author
FROM
    public.level l
    LEFT JOIN public.level_item i ON i.id_level = l.id
        AND i.publicly_visible
        AND NOT i.deleted
    LEFT JOIN akane_items a ON a.workshop_id = i.workshop_id AND a.id_level = l.id AND a.active
WHERE
    l.publicly_visible
ORDER BY
    l.id, (a.original IS FALSE), a.original DESC NULLS LAST, i.updated_at DESC, i.id;

CREATE UNIQUE INDEX ON tracks (id);

CREATE INDEX ON tracks (hash);

CREATE TEMP TABLE runs ON COMMIT DROP AS
WITH history AS (
    SELECT
        r.id,
        p.sid,
        r.id_level lid,
        r.time::double precision seconds,
        r.date_created stamp,
        r.mod_version,
        t.apex AS target,
        min(r.time) OVER (PARTITION BY r.id_level,
            p.sid ORDER BY r.date_created,
            r.id ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) prev,
        min(r.time) OVER (PARTITION BY r.id_level ORDER BY r.date_created,
            r.id ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) best
    FROM public.record r
    JOIN people p ON p.id = r.id_user
    JOIN tracks t ON t.id = r.id_level
    WHERE r.record_eligible
    AND r.date_created < (
    SELECT
        finish
    FROM period)
)
SELECT
    *, stamp::date AS day, prev IS NULL
    OR seconds < prev pb, best IS NULL
    OR seconds < best wr
FROM (
    SELECT history.*,
        count(*) FILTER (WHERE seconds <= target AND (prev IS NULL OR prev > target))
            OVER (PARTITION BY lid) AS holders,
        first_value(sid) OVER fastest_run AS leader,
        first_value(seconds) OVER fastest_run AS fastest
    FROM history
    WINDOW fastest_run AS (PARTITION BY lid ORDER BY seconds, stamp, id)
) ranked
WHERE
    stamp >= (
        SELECT
            start_at
        FROM
            period);

CREATE INDEX ON runs (lid, sid);

CREATE INDEX ON runs (sid, day);

ANALYZE runs;

CREATE TEMP TABLE totals ON COMMIT DROP AS
SELECT
    coalesce(sid, 0)
    OWNER, count(*) n, count(DISTINCT sid) racers, count(DISTINCT lid) levels, count(*) FILTER (WHERE pb) pbs, count(*) FILTER (WHERE wr) wrs, sum((prev - seconds) * 1000) FILTER (WHERE pb) saved, count(*) FILTER (WHERE pb
        AND prev IS NOT NULL) improved, sum(seconds) / 3600 hours, count(DISTINCT day) days
FROM
    runs
GROUP BY
    GROUPING SETS ((sid), ());

INSERT INTO cards
SELECT
    OWNER,
    c,
    d
FROM
    totals
    CROSS JOIN LATERAL (
        VALUES (3, jsonb_build_array(pbs, wrs, saved)),
            (88, jsonb_build_array(n, pbs, wrs, levels)),
            (92, jsonb_build_array(hours, days, levels)),
            (104, jsonb_build_array(saved, improved))) v (c, d)
WHERE (OWNER = 0) = (c = 3);

INSERT INTO scores
SELECT
    OWNER,
    c,
    s
FROM
    totals
    CROSS JOIN LATERAL (
        VALUES (43, n),
            (44, pbs),
            (45, wrs),
            (47, levels),
            (51, hours)) v (c, s)
WHERE
    OWNER <> 0;

INSERT INTO cards
SELECT
    sid,
    code,
    jsonb_build_array(day, hash, seconds * 1000, id)
FROM ( SELECT DISTINCT ON (sid, code)
        sid,
        code,
        day,
        t.hash,
        r.seconds,
        r.id
    FROM
        runs r
        JOIN tracks t ON t.id = r.lid
        CROSS JOIN (
            VALUES (90),
                (91)) k (code)
        ORDER BY
            sid,
            code,
            CASE WHEN code = 90 THEN
                stamp
            END,
            stamp DESC,
            r.id DESC) x;

CREATE TEMP TABLE days ON COMMIT DROP AS
SELECT
    coalesce(sid, 0)
    OWNER, day, count(*) n
FROM
    runs
GROUP BY
    GROUPING SETS ((sid, day), (day));

INSERT INTO cards WITH streak AS (
    SELECT
        *,
        day - row_number() OVER (PARTITION BY OWNER ORDER BY day)::int grp
    FROM days
) SELECT DISTINCT ON (OWNER)
    OWNER,
95,
jsonb_build_array(count(*), min(day), max(day))
FROM
    streak
WHERE
    OWNER <> 0
GROUP BY
    OWNER,
    grp
ORDER BY
    OWNER,
    count(*) DESC,
    min(day);

INSERT INTO cards WITH series AS (
    SELECT
        OWNER,
        m,
        sum(n) FILTER (WHERE extract(month FROM day) = m) mn,
        sum(n) FILTER (WHERE extract(isodow FROM day) = m) wd
    FROM
        days
        CROSS JOIN generate_series(1, 12) m
    GROUP BY
        OWNER,
        m
),
calendar AS (
    SELECT
        OWNER,
        jsonb_agg(coalesce(mn, 0)
        ORDER BY m) months,
        jsonb_agg(coalesce(wd, 0)
        ORDER BY m) FILTER (WHERE m <= 7) weekdays,
        (array_agg(m ORDER BY mn DESC NULLS LAST, m))[1] busiest,
        max(mn) peak,
        (array_agg(m ORDER BY wd DESC NULLS LAST, m))[1] weekday,
        max(wd) most
    FROM
        series
    GROUP BY
        OWNER
),
peak AS (
    SELECT DISTINCT ON (OWNER)
        OWNER,
        day,
        n
    FROM
        days
    ORDER BY
        OWNER,
        n DESC,
        day
)
SELECT
    OWNER,
    c,
    d
FROM
    calendar
    JOIN peak USING (OWNER)
    JOIN totals t USING (OWNER)
    CROSS JOIN LATERAL (
        VALUES (6, months || jsonb_build_array('m' || busiest, day, t.days)),
            (7, weekdays),
            (93, months || jsonb_build_array('m' || busiest, calendar.peak)),
            (94, jsonb_build_array('w' || weekday, most)),
            (96, weekdays || jsonb_build_array(day, peak.n))) v (c, d)
WHERE (OWNER = 0) = (c < 90);

INSERT INTO cards
SELECT
    OWNER,
    9,
    jsonb_agg(value ORDER BY mod_version, ord)
FROM (
    SELECT
        coalesce(sid, 0)
        OWNER,
        mod_version,
        count(*) n
    FROM
        runs
    GROUP BY
        GROUPING SETS ((sid,
                mod_version),
            (mod_version))) x
    CROSS JOIN LATERAL (
        VALUES (1, to_jsonb (mod_version)),
            (2, to_jsonb (n))) v (ord, value)
GROUP BY
    OWNER;

CREATE TEMP TABLE finishes ON COMMIT DROP AS SELECT DISTINCT ON (sid, lid)
    sid, lid, seconds, id, day, pb, holders, leader, fastest,
    bool_or(seconds <= target AND (prev IS NULL OR prev > target)) OVER (PARTITION BY sid, lid) earned_apex,
    count(*) OVER (PARTITION BY sid, lid) n, max(seconds) OVER (PARTITION BY sid, lid) slow
FROM
    runs
ORDER BY
    sid, lid, seconds, stamp, id;

INSERT INTO scores
SELECT
    sid,
    46,
    max(n)
FROM
    finishes
GROUP BY
    sid;

INSERT INTO cards
SELECT
    sid,
    97,
    jsonb_agg(value ORDER BY pos, ord)
FROM (
    SELECT
        *,
        row_number() OVER (PARTITION BY sid ORDER BY n DESC, lid) pos
    FROM finishes) f
    JOIN tracks t ON t.id = f.lid
    CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(hash, n, seconds * 1000, f.id))
    WITH ORDINALITY v (value, ord)
WHERE
    pos <= 6
GROUP BY
    sid;

INSERT INTO cards SELECT DISTINCT ON (f.sid)
    f.sid,
    105,
    jsonb_build_array(hash, (slow - f.seconds) * 1000, slow * 1000, r.id, f.seconds * 1000, f.id)
FROM
    finishes f
    JOIN tracks t ON t.id = f.lid
    JOIN runs r ON r.sid = f.sid
        AND r.lid = f.lid
        AND r.seconds = slow
WHERE
    slow > f.seconds
ORDER BY
    f.sid,
    slow - f.seconds DESC,
    f.lid,
    r.id;

CREATE INDEX ON finishes (lid, seconds);

CREATE TEMP TABLE medals ON COMMIT DROP AS
SELECT
    f.*, t.adventure, t.hash, CASE WHEN seconds <= apex THEN
        6
    WHEN seconds <= expert THEN
        5
    WHEN seconds <= author THEN
        4
    WHEN seconds <= gold THEN
        3
    WHEN seconds <= silver THEN
        2
    WHEN seconds <= bronze THEN
        1
    END tier, rank() OVER (PARTITION BY lid ORDER BY seconds) place
FROM
    finishes f
    JOIN tracks t ON t.id = f.lid;

CREATE INDEX ON medals (lid, seconds);

ANALYZE medals;

CREATE TEMP TABLE tiers ON COMMIT DROP AS
SELECT
    coalesce(sid, 0)
    OWNER, count(*) FILTER (WHERE tier = 1) b, count(*) FILTER (WHERE tier = 2) s, count(*) FILTER (WHERE tier = 3) g, count(*) FILTER (WHERE tier = 4) a, count(*) FILTER (WHERE tier = 5) e, count(*) FILTER (WHERE tier = 6) x,
    count(*) FILTER (WHERE tier = 6 AND earned_apex) crossings, count(*) FILTER (WHERE tier = 6
        AND holders = 1 AND earned_apex) exclusive
FROM
    medals
WHERE
    pb
GROUP BY
    GROUPING SETS ((sid), ());

INSERT INTO cards
SELECT
    OWNER,
    CASE WHEN OWNER = 0 THEN
        16
    ELSE
        110
    END,
    jsonb_build_array(b, s, g, a, e, x)
FROM
    tiers;

INSERT INTO scores
SELECT
    OWNER,
    c,
    sco
FROM
    tiers
    CROSS JOIN LATERAL (
        VALUES (49, x),
            (50, exclusive)) v (c, sco)
WHERE
    OWNER > 0;

INSERT INTO cards
SELECT
    OWNER, 112, jsonb_build_array(100.0 * exclusive / crossings, exclusive)
FROM tiers
WHERE OWNER > 0 AND exclusive > 0;

-- Rank one eligible PB per racer against all history before the cutoff.
-- Only count PBs set during the recap year, including ties at each cutoff.
INSERT INTO cards
WITH personal_bests AS (
    SELECT DISTINCT ON (r.id_level, r.id_user)
        r.id_level, p.sid, r.time, r.date_created
    FROM public.record r
    JOIN people p ON p.id = r.id_user
    JOIN tracks t ON t.id = r.id_level
    WHERE r.record_eligible AND r.date_created < (SELECT finish FROM period)
    ORDER BY r.id_level, r.id_user, r.time, r.date_created, r.id
), placements AS (
    SELECT sid, date_created, rank() OVER (PARTITION BY id_level ORDER BY time) AS place
    FROM personal_bests
)
SELECT sid, 108, jsonb_build_array(
    count(*) FILTER (WHERE place = 1),
    count(*) FILTER (WHERE place <= 3),
    count(*) FILTER (WHERE place <= 6),
    count(*) FILTER (WHERE place <= 12))
FROM placements
WHERE date_created >= (SELECT start_at FROM period) AND place <= 12
GROUP BY sid;

INSERT INTO cards SELECT DISTINCT ON (sid)
    sid,
    106,
    jsonb_build_array(hash, (seconds - fastest) * 1000)
FROM
    medals
WHERE
    sid <> leader AND pb
ORDER BY
    sid,
    seconds - fastest,
    lid;

INSERT INTO cards
SELECT
    sid,
    116,
    jsonb_build_array(count(DISTINCT lid), count(DISTINCT series), count(DISTINCT lid) FILTER (WHERE tier IS NOT NULL), 100.0 * count(DISTINCT lid) / nullif ((
            SELECT
                count(DISTINCT id_level)
            FROM public.adventure_level_membership), 0))
FROM
    medals
    JOIN public.adventure_level_membership ON id_level = lid
GROUP BY
    sid;

INSERT INTO cards
SELECT
    p.sid,
    89,
    jsonb_build_array(nullif (b.rank, -1), nullif (h.rank, -1), nullif (b.points, -1), nullif (h.points, -1), nullif (b.total_points, -1), nullif (h.total_points, -1))
FROM
    people p
    JOIN totals ON OWNER = sid
    CROSS JOIN period
    LEFT JOIN LATERAL (
        SELECT
            *
        FROM
            public.user_points_history
        WHERE
            id_user = p.id
            AND date_created < start_at
        ORDER BY
            date_created DESC,
            id DESC
        LIMIT 1) b ON TRUE
    LEFT JOIN LATERAL (
        SELECT
            *
        FROM
            public.user_points_history
        WHERE
            id_user = p.id
            AND date_created < finish
        ORDER BY
            date_created DESC,
            id DESC
        LIMIT 1) h ON TRUE
WHERE h.id IS NOT NULL;

INSERT INTO cards WITH prior AS (
    SELECT r.id_user, max(r.date_created) last_run
    FROM public.record r
    JOIN people p ON p.id = r.id_user
    JOIN tracks t ON t.id = r.id_level
    CROSS JOIN period
    WHERE r.record_eligible AND r.date_created < start_at
    GROUP BY r.id_user
),
previous AS (
    SELECT count(*) n FROM prior, period
    WHERE last_run >= start_at - interval '1 year'
)
SELECT
    0,
    2,
    jsonb_build_array(count(*) FILTER (WHERE id_user IS NULL), count(id_user), 100.0 * (count(*) - n) / nullif (n, 0))
FROM ( SELECT DISTINCT
        sid
    FROM
        runs) r
    JOIN people USING (sid)
    LEFT JOIN prior ON id_user = id
    CROSS JOIN previous
GROUP BY
    n;
