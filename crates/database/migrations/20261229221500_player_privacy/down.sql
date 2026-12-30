DROP FUNCTION zc_private.player_privacy(bigint,bigint,text,bigint);
DROP POLICY visible_players ON public."user";
ALTER TABLE public."user" DISABLE ROW LEVEL SECURITY;
DROP FUNCTION zc_private.restore_player_name(bigint,text);
DROP TRIGGER guard_player_name ON public."user";
DROP FUNCTION zc_private.guard_player_name();
DROP TABLE zc_private.privacy_ghost, zc_private.privacy_action;
COMMENT ON COLUMN public."user".banned IS NULL;
ALTER TABLE public."user" DROP COLUMN deleted;
