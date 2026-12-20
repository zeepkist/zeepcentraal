ALTER TABLE public.discord_activity_event
    DROP CONSTRAINT "CK_discord_activity_event_kind",
    ADD CONSTRAINT "CK_discord_activity_event_kind"
    CHECK (kind IN ('workshop', 'personal_best', 'world_record', 'rank_batch', 'vote'));

CREATE TRIGGER trg__discord_personal_best_event
AFTER INSERT OR UPDATE OF id_record ON public.personal_best_global
FOR EACH ROW WHEN (coalesce(current_setting('zc.validation_correction',true),'off')<>'on')
EXECUTE FUNCTION zc_private.tg_discord_personal_best_event();

CREATE TRIGGER trg__discord_vote_event
AFTER INSERT OR UPDATE OF value ON public.vote
FOR EACH ROW EXECUTE FUNCTION zc_private.tg_discord_vote_event();
