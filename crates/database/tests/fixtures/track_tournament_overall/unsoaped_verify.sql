DO $$ BEGIN
    IF (SELECT count(*) FROM cards) <> 5 OR
       (SELECT data FROM cards WHERE owner = 0 AND code = 182) IS DISTINCT FROM
       '[0,10,1,"76561198000000002",1,14000,0,10,1,"76561198000000001",2,13960,0,10,1,"76561198000000003",3,900]'::jsonb
    THEN RAISE EXCEPTION 'Incorrect live podium or season scope'; END IF;
    IF (SELECT data FROM cards WHERE owner = 76561198000000004 AND code = 183)
       IS DISTINCT FROM '[0,10,1,3,900,1,4]'::jsonb
    THEN RAISE EXCEPTION 'Tied player missing or incorrect ranked player count'; END IF;
END $$;
ROLLBACK TO recap;
