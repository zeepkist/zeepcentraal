BEGIN;
SET LOCAL TIME ZONE 'UTC';
-- Synthetic history must be independent of live ingestion and downstream queues.
SET LOCAL session_replication_role = REPLICA;
INSERT INTO public."user" (id, steam_id, steam_name) OVERRIDING SYSTEM VALUE
SELECT
    i,
    CASE WHEN i = 2 THEN 76561198041027402 ELSE 76561198000000000 + i END,
    'Player ' || i
FROM
    generate_series(1, 23) i;
INSERT INTO public.level (id, hash, xx_hash, publicly_visible) OVERRIDING SYSTEM VALUE
    VALUES (1, repeat('a', 40), repeat('b', 32), TRUE);
INSERT INTO public.record (id_user, id_level, time, game_version, mod_version, date_created, record_eligible)
VALUES
    (1, 1, 11, '1', '2.1', '2025-12-31 23:59:59+00', TRUE),
    (1, 1, 12, '1', '2.1', '2026-01-01 00:00:00+00', TRUE),
    (1, 1, 10, '1', '2.2', '2026-06-01 00:00:00+00', TRUE),
    (1, 1, 9, '1', '2.2', '2026-07-01 00:00:00+00', FALSE),
    (1, 1, 8, '1', '2.3', '2027-01-01 00:00:00+00', TRUE);
INSERT INTO public.vote (id_user, id_level, value, date_created)
SELECT
    i,
    1,
    2,
    '2026-01-01 00:00:00+00'
FROM
    generate_series(2, 22) i;
INSERT INTO public.favourite (id_user, id_level, date_created)
    VALUES (23, 1, '2026-06-01 00:00:00+00'), (22, 1, '2024-06-01 00:00:00+00');
INSERT INTO public.level (id, hash, xx_hash, publicly_visible) OVERRIDING SYSTEM VALUE
    VALUES (2, repeat('c', 40), repeat('d', 32), TRUE),
    (5, repeat('3', 40), repeat('4', 32), TRUE),
    (6, repeat('5', 40), repeat('6', 32), TRUE),
    (7, repeat('7', 40), repeat('8', 32), TRUE);
INSERT INTO public.workshop_item (workshop_id, author_id, name, image_url, created_at, publicly_visible)
SELECT i, 76561198041027402, 'Upload', '', CASE WHEN i = 3 THEN '2025-01-01' ELSE '2026-01-01' END::date, i <> 3
FROM generate_series(1, 3) i;
-- Official Adventure levels share the Workshop creator's Steam ID.
INSERT INTO public.level (id, hash, xx_hash, publicly_visible, adventure) OVERRIDING SYSTEM VALUE
VALUES (8, repeat('9', 40), repeat('a', 32), TRUE, TRUE);
INSERT INTO public.workshop_item (workshop_id, author_id, name, image_url, created_at, publicly_visible)
VALUES (0, 76561198041027402, 'Adventure', '', '2026-01-01', TRUE);
-- January pack, later re-uploads, and two levels in one previous-year pack.
UPDATE public.workshop_item SET created_at = '2026-07-01' WHERE workshop_id = 2;
INSERT INTO public.workshop_item (workshop_id, author_id, name, image_url, created_at, publicly_visible)
VALUES (6, 76561198041027402, 'Prior pack', '', '2025-02-01', TRUE);
INSERT INTO public.level_item (id_level, workshop_id, author_id, name, image_url, file_author, file_uid,
    validation_time_author, validation_time_gold, validation_time_silver, validation_time_bronze,
    validation_time_expert, validation_time_apex, deleted, publicly_visible, created_at, updated_at)
SELECT lid, wid, 76561198041027402, 'Track', '', 'Author', lid::text, 16, 20, 25, 30, 14, 12, FALSE, TRUE, '2026-01-01', '2026-01-01'
FROM (VALUES (1, 1), (2, 1), (5, 1), (5, 3), (1, 2), (6, 2), (6, 6), (7, 6), (8, 0), (8, 1)) items(lid, wid);
UPDATE public.level_item SET created_at = '2025-02-01', updated_at = '2025-02-01' WHERE workshop_id = 6;
-- Removed association still dates level 6. Private upload cannot backdate level 5.
UPDATE public.level_item SET deleted = TRUE, publicly_visible = FALSE WHERE workshop_id = 6;
INSERT INTO public.level_metadata (id_level, amount_blocks, amount_checkpoints, amount_finishes, type_ground, type_skybox, publicly_visible, blocks)
VALUES (1, 1, 0, 1, 0, 0, TRUE, '[{"Id":1,"Paints":[1,2147483648],"d":{"n":[]}}]'),
    (2, 3, 0, 1, 0, 0, TRUE, '[{"i":2,"Paints":{},"d":{"n":{"p0":2,"p1":2147483648}}},{"i":2147483648},{"i":3,"d":{"n":null}}]');
INSERT INTO public.user_points (id_user, rank, points, total_points) VALUES (1, 5, 20, 30);
INSERT INTO public.record_statistic (id_record, time, has_input_data, turn_left_time, turn_right_time)
SELECT id, 9, TRUE, 2, 1 FROM public.record WHERE time = 12;
INSERT INTO public.user_point_contribution (id_user, id_level, id_record, contribution_rank, level_position, level_points, level_decayed_points, player_decayed_points, record_eligible)
SELECT 1, 1, id, 1, 1, 30, 25, 20, TRUE FROM public.record WHERE time = 8;
INSERT INTO public.zsl_points_structure (id, name, points, minimum_points, best_of) OVERRIDING SYSTEM VALUE
VALUES (1, 'Points', ARRAY[10, 5], 1, 1);
INSERT INTO public.zsl_season (id, id_points_structure, name, start_date, end_date) OVERRIDING SYSTEM VALUE
VALUES (1, 1, 'Season', '2026-01-01', '2026-12-31');
INSERT INTO public.zsl_round (id, id_season, name, event_date, workshop_id, round) OVERRIDING SYSTEM VALUE
VALUES (1, 1, 'Round', '2026-04-01', 1, 1);
INSERT INTO public.zsl_round_result (id_round, id_user, position, points) VALUES (1, 2, 1, 10);
INSERT INTO public.zsl_level (id, id_round, id_level) OVERRIDING SYSTEM VALUE VALUES (1, 1, 1), (2, 1, 2);
INSERT INTO public.zsl_level_result (id_level, id_user, position, points, time)
VALUES (1, 2, 1, 5, 10), (2, 2, 1, 5, 10), (1, 1, 2, 3, 11);
-- A newer re-upload, a solo round item and an original in a mixed upload.
INSERT INTO public."user" (id, steam_id, steam_name) OVERRIDING SYSTEM VALUE
VALUES (24, 76561198031919228, 'Round publisher');
INSERT INTO public.level (id, hash, xx_hash, publicly_visible) OVERRIDING SYSTEM VALUE
VALUES (3, repeat('e', 40), repeat('f', 32), TRUE), (4, repeat('1', 40), repeat('2', 32), TRUE);
INSERT INTO public.workshop_item (workshop_id, author_id, name, image_url, created_at, publicly_visible)
SELECT i, 76561198031919228, 'Upload', '', '2026-04-01', TRUE FROM generate_series(4, 5) i;
UPDATE public.zsl_round SET workshop_id = 4 WHERE id = 1;
INSERT INTO public.level_item (id_level, workshop_id, author_id, name, image_url, file_author, file_uid,
    validation_time_author, validation_time_gold, validation_time_silver, validation_time_bronze,
    deleted, publicly_visible, created_at, updated_at)
SELECT lid, wid, 76561198031919228, 'Track', '', 'Publisher', lid::text, 16, 20, 25, 30,
    FALSE, TRUE, '2026-04-01', '2026-04-01'
FROM (VALUES (1, 5), (3, 4), (4, 5)) items(lid, wid);
UPDATE public.level_item SET date_created = created_at;
-- Steam item created in March, after January pack creation and before May import.
UPDATE public.level_item SET created_at = '2026-03-01', date_created = '2026-05-01'
WHERE workshop_id = 1 AND id_level = 2;
-- Player 3 finishes #2/10, #1/5, #2/20, #1/2. The active #1/20 must not count.
INSERT INTO public.track_tournament
    (id, type, slug, id_level, start_at, end_at, finalized_at, overall_competitive, points_version)
    OVERRIDING SYSTEM VALUE
SELECT i, 2, d::date::text, i, d, d + interval '1 day',
    CASE WHEN i < 5 THEN d + interval '1 day' END,
    CASE WHEN i < 5 THEN i <> 3 END, 1
FROM generate_series(1,5) i
CROSS JOIN LATERAL (SELECT '2026-01-01Z'::timestamptz + (i-1)*interval '1 day' d) dates;
INSERT INTO public.track_tournament_result (id_tournament,id_user,id_record,time,rank,points)
SELECT event, 3 + (pos + size - place) % size, 1, 10 + pos, pos, 1002 - 2 * pos
FROM (VALUES (1,10,2),(2,5,1),(3,20,2),(4,2,1),(5,20,1)) fields(event,size,place)
CROSS JOIN LATERAL generate_series(1,size) pos;
COMMIT;
