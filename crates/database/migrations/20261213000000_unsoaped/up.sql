CREATE TABLE public.unsoaped (
    year smallint PRIMARY KEY,
    stats jsonb NOT NULL
);
CREATE TABLE public.unsoaped_player (
    steam_id bigint NOT NULL,
    year smallint NOT NULL REFERENCES public.unsoaped(year),
    stats jsonb NOT NULL,
    PRIMARY KEY (steam_id, year)
);
GRANT SELECT ON public.unsoaped, public.unsoaped_player TO zeepcentraal_graphql;

CREATE FUNCTION public.unsoaped_recap(recap_year integer DEFAULT NULL, player_id bigint DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog AS $$
    SELECT jsonb_build_object('year',u.year,'stats',CASE WHEN player_id IS NULL THEN u.stats ELSE p.stats END)
    FROM public.unsoaped u
    LEFT JOIN public.unsoaped_player p ON p.year=u.year AND p.steam_id=player_id
    WHERE recap_year IS NULL OR u.year=recap_year
    ORDER BY u.year DESC LIMIT 1
$$;
REVOKE ALL ON FUNCTION public.unsoaped_recap(integer,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.unsoaped_recap(integer,bigint) TO zeepcentraal_graphql;
