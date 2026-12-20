DROP TRIGGER trg__discord_personal_best_event ON public.personal_best_global;
DROP TRIGGER trg__discord_vote_event ON public.vote;

-- Keep historical events while restricting new writes.
ALTER TABLE public.discord_activity_event
    DROP CONSTRAINT "CK_discord_activity_event_kind",
    ADD CONSTRAINT "CK_discord_activity_event_kind"
    CHECK (kind IN ('workshop', 'world_record', 'rank_batch')) NOT VALID;
