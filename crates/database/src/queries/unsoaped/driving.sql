CREATE TEMP TABLE driving ON COMMIT DROP AS
SELECT
    coalesce(sid, 0)
    OWNER, sum(distance::float8) / 1000 km, sum(horn_count) FILTER (WHERE has_input_data) horns, sum(horn_time::float8) FILTER (WHERE has_input_data) / 3600 honking, count(*) FILTER (WHERE has_input_data
        AND horn_count = 0) silent, count(*) FILTER (WHERE has_input_data) inputs, sum(brake_count) FILTER (WHERE has_input_data) brakes, sum(brake_time::float8) FILTER (WHERE has_input_data) braking, count(*) FILTER (WHERE has_input_data
        AND brake_count = 0) free, sum(turn_left_time::float8) FILTER (WHERE has_input_data) / 3600 lft, sum(turn_right_time::float8) FILTER (WHERE has_input_data) / 3600 rgt, sum(s.time::float8 - turn_left_time - turn_right_time) FILTER (WHERE has_input_data) / 3600 straight, sum(time_in_air::float8) FILTER (WHERE has_air_data) air, sum(time_on_1_wheel::float8) FILTER (WHERE has_wheel_data) one, sum(time_on_2_wheels::float8) FILTER (WHERE has_wheel_data) two, sum(time_on_3_wheels::float8) FILTER (WHERE has_wheel_data) three, sum(time_on_4_wheels::float8) FILTER (WHERE has_wheel_data) four, sum(distance_on_tarmac::float8) FILTER (WHERE has_surface_data) / 1000 tarmac, sum(distance_on_grass::float8) FILTER (WHERE has_surface_data) / 1000 grass, sum(distance_on_sand::float8) FILTER (WHERE has_surface_data) / 1000 sand, sum(coalesce(distance_on_ice1, 0)::float8 + coalesce(distance_on_ice2, 0) + coalesce(distance_on_ice3, 0)) FILTER (WHERE has_surface_data) / 1000 ice, sum(distance_on_soap::float8) FILTER (WHERE has_surface_data) / 1000 soap, sum(distance_on_wood::float8) FILTER (WHERE has_surface_data) / 1000 wood, sum(distance_on_mud::float8) FILTER (WHERE has_surface_data) / 1000 mud, max(max_speed) FILTER (WHERE max_speed < 500) peak,
    avg(average_speed) FILTER (WHERE max_speed < 500) mean,
    max(average_speed) FILTER (WHERE max_speed < 500) speed
FROM
    runs r
    JOIN public.record_statistic s ON s.id_record = r.id
GROUP BY
    GROUPING SETS ((sid), ());

INSERT INTO cards WITH road AS (
    SELECT
        *,
        100 * tarmac / nullif (tarmac + grass + sand + ice + soap + wood + mud, 0) share
    FROM
        driving
)
SELECT
    OWNER,
    c,
    d
FROM
    road
    JOIN totals USING (OWNER)
    CROSS JOIN LATERAL (
        SELECT
            (array_agg(label ORDER BY distance DESC, label))[1] favourite,
            (array_agg(label ORDER BY distance, label))[1] rare
        FROM (
            VALUES ('tarmac', tarmac),
                ('grass', grass),
                ('sand', sand),
                ('ice', ice),
                ('soap', soap),
                ('wood', wood),
                ('mud', mud)) s (label, distance)
        WHERE
            distance > 0) s
    CROSS JOIN LATERAL (
        VALUES (4, jsonb_build_array(hours / 8760, km)),
            (5, jsonb_build_array(km / 40075, km / 384400)),
            (10, jsonb_build_array(tarmac, grass, sand, ice, soap, wood, mud, favourite, rare)),
            (11, jsonb_build_array(horns, honking, horns::float8 / nullif (inputs, 0))),
            (13, jsonb_build_array(lft, rgt, straight)),
            (14, jsonb_build_array(air, one, two, three, four)),
            (15, jsonb_build_array(peak, mean)),
            (117, jsonb_build_array(km, km / 40075, km / 42.195)),
            (118, jsonb_build_array(tarmac, grass, sand, ice, soap, wood, mud, favourite, (
                        SELECT
                            share
                        FROM road
                        WHERE
                            OWNER = 0), share)),
            (119,
                jsonb_build_array(lft, rgt, straight)),
            (120,
                jsonb_build_array(horns, honking, silent)),
            (121,
                jsonb_build_array(air, one, two, three, four))) v (c,
        d)
WHERE (OWNER = 0) = (c < 100);

INSERT INTO cards
SELECT
    OWNER,
    12,
    jsonb_build_array(brakes, braking / CASE WHEN OWNER = 0 THEN
            3600
        ELSE
            1
        END, free)
FROM
    driving;

INSERT INTO cards SELECT DISTINCT ON (sid)
    sid,
    123,
    jsonb_build_array(average_speed, seconds * 1000, r.id, hash)
FROM
    runs r
    JOIN public.record_statistic ON id_record = r.id
    JOIN tracks t ON t.id = r.lid
WHERE
    average_speed > 0
ORDER BY
    sid,
    average_speed DESC,
    r.id;

INSERT INTO scores
SELECT
    OWNER,
    c,
    s
FROM
    driving
    CROSS JOIN LATERAL (
        VALUES (48, speed),
            (52, km),
            (53, air / 3600),
            (54, horns),
            (55, brakes),
            (56, ice),
            (57, mud),
            (58, wood),
            (59, grass),
            (60, sand),
            (61, soap),
            (62, one / 3600),
            (63, CASE WHEN lft + rgt >= 10 THEN
                    100 * lft / (lft + rgt)
                END),
            (64, CASE WHEN lft + rgt >= 10 THEN
                    100 * rgt / (lft + rgt)
                END)) v (c, s)
WHERE
    OWNER > 0;

WITH rooms AS (
    SELECT
        host_id,
        first_seen::date AS day,
        peak_players,
        levels_played,
        extract(epoch FROM last_seen - first_seen) duration
    FROM
        public.lobby,
        period
    WHERE
        first_seen >= start_at
        AND first_seen < finish
        AND is_public
        AND host_id <> 76561198679467221
),
daily AS (
    SELECT
        day,
        count(*) n
    FROM
        rooms
    GROUP BY
        day
),
hosts AS (
    SELECT
        host_id,
        count(*) n
    FROM
        rooms
    GROUP BY
        host_id
    ORDER BY
        n DESC,
        host_id
    LIMIT 3
)
INSERT INTO cards
SELECT
    0,
    8,
    jsonb_build_array(min(day), count(*), count(DISTINCT host_id), max(peak_players), avg(duration), avg(levels_played), max(levels_played), (
            SELECT
                count(*)
            FROM hosts)) || (
        SELECT
            jsonb_agg(value ORDER BY n DESC, host_id, ord)
        FROM
            hosts
        CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(host_id::text, n))
        WITH ORDINALITY x (value, ord)) || (
    SELECT
        jsonb_agg(coalesce(n, 0)
        ORDER BY d)
    FROM
        generate_series((
            SELECT
                min(day)
            FROM rooms), (
            SELECT
                finish - interval '1 day'
            FROM period), interval '1 day') d
    LEFT JOIN daily ON day = d)
FROM
    rooms
HAVING
    count(*) >= 1;
