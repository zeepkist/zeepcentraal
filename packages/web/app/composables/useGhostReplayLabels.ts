export function useGhostReplayLabels() {
	const { t } = useAppI18n()
	return computed(() => ({
		loadingTitle: t('pages.recordDetail.replay.loadingTitle'),
		loadingDescription: t('pages.recordDetail.replay.loadingDescription'),
		failedTitle: t('pages.recordDetail.replay.failedTitle'),
		failedDescription: (count: number) =>
			t('pages.recordDetail.replay.failedDescription', { count }),
		retry: t('pages.recordDetail.replay.retry'),
		viewer: {
			frameRate: (current: number, target: number) =>
				t('pages.recordDetail.replay.frameRateStatus', { current, target }),
			approximateGeometry: t('pages.recordDetail.replay.approximateGeometry'),
			emptyTitle: t('pages.recordDetail.replay.emptyTitle'),
			emptyDescription: t('pages.recordDetail.replay.emptyDescription'),
			contextLostTitle: t('pages.recordDetail.replay.contextLostTitle'),
			contextLostDescription: t('pages.recordDetail.replay.contextLostDescription'),
			unavailableTitle: t('pages.recordDetail.replay.unavailableTitle'),
			unavailableDescription: t('pages.recordDetail.replay.unavailableDescription'),
		},
		controls: {
			play: t('pages.recordDetail.replay.controls.play'),
			pause: t('pages.recordDetail.replay.controls.pause'),
			timeline: t('pages.recordDetail.replay.controls.timeline'),
			previousFrame: t('pages.recordDetail.replay.controls.previousFrame'),
			nextFrame: t('pages.recordDetail.replay.controls.nextFrame'),
			speed: t('pages.recordDetail.replay.controls.speed'),
			loop: t('pages.recordDetail.replay.controls.loop'),
			orbit: t('pages.recordDetail.replay.controls.orbit'),
			isometric: t('pages.recordDetail.replay.controls.isometric'),
			follow: t('pages.recordDetail.replay.controls.follow'),
			frameRoute: t('pages.recordDetail.replay.controls.frameRoute'),
			fullScreen: t('pages.recordDetail.replay.controls.fullScreen'),
			exitFullScreen: t('pages.recordDetail.replay.controls.exitFullScreen'),
		},
	}))
}
