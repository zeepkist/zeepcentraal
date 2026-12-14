CREATE TRIGGER trg__live_query_invalidate AFTER INSERT OR UPDATE OR DELETE ON public.unsoaped
    FOR EACH STATEMENT EXECUTE FUNCTION public.tg__live_query_invalidate();
CREATE TRIGGER trg__live_query_invalidate AFTER INSERT OR UPDATE OR DELETE ON public.unsoaped_player
    FOR EACH STATEMENT EXECUTE FUNCTION public.tg__live_query_invalidate();
