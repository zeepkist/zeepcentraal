SELECT
    pg_try_advisory_xact_lock(1861284952, $1::integer)
    AND ($2
        OR NOT EXISTS (
            SELECT
            FROM
                public.unsoaped
            WHERE
                year = $1)) AS acquired;
