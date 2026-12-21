SAVEPOINT recap;
SET LOCAL TIME ZONE 'UTC';
CREATE TEMP TABLE period AS SELECT '2018-01-01Z'::timestamptz start_at, '2019-01-01Z'::timestamptz finish;
CREATE TEMP TABLE people AS SELECT id, 76561198000000000 + id AS sid FROM public."user";
CREATE TEMP TABLE cards (owner bigint, code int, data jsonb, PRIMARY KEY(owner, code));
INSERT INTO public.track_tournament_result(id_tournament,id_user,id_record,points)
VALUES (413,1,1,960),(413,2,2,1000),(413,3,3,900),(413,4,4,900),(413,5,5,0);
