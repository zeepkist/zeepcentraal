BEGIN;
-- Synthetic history must be independent of live ingestion and downstream queues.
SET LOCAL session_replication_role = REPLICA;
INSERT INTO public."user" (id, steam_id, steam_name) OVERRIDING SYSTEM VALUE
SELECT
    i,
    76561198000000000 + i,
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
    VALUES (23, 1, '2026-06-01 00:00:00+00');
COMMIT;
