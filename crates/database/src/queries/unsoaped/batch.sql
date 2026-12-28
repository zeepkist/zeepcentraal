WITH batch AS (
    SELECT
        OWNER,
        stats
    FROM
        documents
    WHERE
        OWNER > $1
    ORDER BY
        OWNER
    LIMIT 20
),
entities AS (
    SELECT DISTINCT
        b.owner,
        n.key,
        n.name,
        n.image
    FROM
        batch b
        CROSS JOIN LATERAL jsonb_each(b.stats) card
        CROSS JOIN LATERAL jsonb_array_elements_text(card.value) item
        JOIN names n ON n.key = item.value
),
payload AS (
    SELECT
        b.owner,
        jsonb_strip_nulls (jsonb_build_object('v', 1, 'd', b.stats, 'n', p.name,
            'ranked', CASE WHEN b.owner = 0 THEN (
                SELECT jsonb_agg(jsonb_build_object('UID', file_uid, 'Name', name,
                    'Author', file_author, 'WorkshopID', workshop_id) ORDER BY pos)
                FROM ranked_levels
                HAVING count(*) = count(*) FILTER (WHERE workshop_id > 0
                    AND file_uid <> '' AND name <> '' AND file_author <> '')
            ) END, 't', CASE WHEN b.owner = 0 THEN
                (
                    SELECT
                        jsonb_agg(jsonb_build_object('name', name, 'author', file_author, 'uid', file_uid, 'workshopId', workshop_id, 'authorSteamId', author_id::text, 'image', image_url, 'to', '/level/' || upper(hash), 'entrants', entrants, 'eventType', upper(route), 'event', '/' || route || '/' || slug)
                        ORDER BY series, pos)
                    FROM featured
                    CROSS JOIN LATERAL (
                        SELECT
                            CASE series
                            WHEN 0 THEN
                                'totw'
                            WHEN 1 THEN
                                'totm'
                            ELSE
                                'totd'
                            END route) e)
                END, 'e', (
                    SELECT
                        jsonb_object_agg(key, name)
                    FROM entities
                WHERE
                    OWNER = b.owner), 'i', (
                    SELECT
                        jsonb_object_agg(key, image)
                    FROM entities
                WHERE
                    OWNER = b.owner
                    AND image <> ''))) stats
    FROM
        batch b
        LEFT JOIN people p ON p.sid = b.owner
),
community AS (
INSERT INTO public.unsoaped (year, stats)
    SELECT
        $2,
        stats
    FROM
        payload
    WHERE
        OWNER = 0
    RETURNING
        year
),
players AS (
INSERT INTO public.unsoaped_player (steam_id, year, stats)
    SELECT
        OWNER,
        $2,
        stats
    FROM
        payload
    WHERE
        OWNER > 0
        AND (
            SELECT
                count(*)
            FROM
                community) >= 0
        RETURNING
            steam_id
)
SELECT
    coalesce(max(OWNER), -1)::bigint AS cursor,
    count(*) AS size,
    coalesce(sum(pg_column_size(stats)), 0) AS bytes
FROM
    payload;
