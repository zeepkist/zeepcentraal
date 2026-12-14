SET LOCAL lock_timeout = '5s';

COMMENT ON TABLE public.lobby IS E'@behavior -insert -update -delete';
