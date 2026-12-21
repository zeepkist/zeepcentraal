-- Rank across the whole official season before applying recap eligibility or podium limits.
WITH seasons AS MATERIALIZED (
    SELECT p.type, p.period_start, p.period_end > now() OR EXISTS (
        SELECT FROM public.track_tournament t
        WHERE t.type = p.type AND t.start_at >= p.period_start AND t.start_at < p.period_end
          AND t.finalized_at IS NULL
    ) AS provisional, p AS source
    FROM public.track_tournament_overall_period p CROSS JOIN period
    WHERE p.period_start >= period.start_at AND p.period_start < period.finish
), standings AS MATERIALIZED (
    SELECT s.type, extract(month FROM s.period_start)::int AS month, s.provisional::int AS live,
        r.id_user, r.rank, r.total_points, r.events_played,
        count(*) OVER season AS players,
        row_number() OVER (season ORDER BY r.total_points DESC, r.id_user) AS pos
    FROM seasons s
    CROSS JOIN LATERAL public.track_tournament_overall_period_live_standings(s.source) r
    WINDOW season AS (PARTITION BY s.type, s.period_start)
)
INSERT INTO cards
SELECT 0, 182, jsonb_agg(item ORDER BY type, month, pos, ord)
FROM standings JOIN people ON people.id = id_user
CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(type, month, live, sid::text, rank, total_points))
    WITH ORDINALITY a(item, ord)
WHERE pos <= 3
HAVING count(*) > 0
UNION ALL
SELECT sid, 183, jsonb_agg(item ORDER BY type, month, ord)
FROM standings JOIN people ON people.id = id_user
CROSS JOIN LATERAL jsonb_array_elements(jsonb_build_array(type, month, live, rank, total_points, events_played, players))
    WITH ORDINALITY a(item, ord)
GROUP BY sid;
