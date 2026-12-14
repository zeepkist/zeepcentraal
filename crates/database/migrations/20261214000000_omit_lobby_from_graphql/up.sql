SET LOCAL lock_timeout = '5s';

COMMENT ON TABLE public.lobby IS E'@omit\n@behavior -insert -update -delete';
