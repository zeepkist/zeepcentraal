import type { MaybeRefOrGetter, Ref } from 'vue'

import type { UserProfileSummaryModel } from '~/composables/useUserProfileSummary'

export type UseUserProfileOptions = {
	favouritesActive?: MaybeRefOrGetter<boolean>
	recordsActive?: MaybeRefOrGetter<boolean>
	summary?: UserProfileSummaryModel
	viewerId?: Ref<number | undefined>
	workshopActive?: MaybeRefOrGetter<boolean>
}

export function useUserProfile(steamId: Ref<string>, options: UseUserProfileOptions = {}) {
	const summaryData = options.summary ?? useUserProfileSummary(steamId)
	const career = useUserCareer(steamId, summaryData)
	const competition = useViewportPrefetch()
	const superLeague = useUserSuperLeague(steamId, summaryData, competition.active)
	const dailyTournaments = useUserTrackTournaments(steamId, summaryData, 2, competition.active)
	const weeklyTournaments = useUserTrackTournaments(steamId, summaryData, 0, competition.active)
	const monthlyTournaments = useUserTrackTournaments(steamId, summaryData, 1, competition.active)
	const results = useUserResults(steamId, summaryData, options.recordsActive ?? true)
	const viewerId = options.viewerId ?? computed(() => undefined)
	const profileUserId = computed(() => summaryData.user.value?.id)
	const levels = useUserLevels(steamId, summaryData, options.workshopActive ?? true, viewerId)
	const favourites = useUserFavouriteLevels(
		profileUserId,
		viewerId,
		options.favouritesActive ?? true,
	)

	async function prefetchCritical() {
		await summaryData.prefetchCritical()
	}

	return {
		...career,
		...favourites,
		...levels,
		...results,
		...superLeague,
		competitionTarget: competition.target,
		dailyTournaments,
		weeklyTournaments,
		monthlyTournaments,
		prefetchCritical,
		profile: summaryData.profile,
		summary: summaryData.summary,
		user: summaryData.user,
		voteDistribution: summaryData.voteDistribution,
	}
}
