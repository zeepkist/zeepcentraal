CREATE TEMP TABLE period ON COMMIT DROP AS
SELECT
    make_date($1, 1, 1)::timestamptz AS start_at, make_date($1 + 1, 1, 1)::timestamptz AS finish;
