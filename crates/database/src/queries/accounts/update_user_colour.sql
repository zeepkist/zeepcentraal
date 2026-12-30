UPDATE public."user"
SET colour = $2, date_updated = clock_timestamp()
WHERE id = $1 AND NOT banned AND colour <> $2
