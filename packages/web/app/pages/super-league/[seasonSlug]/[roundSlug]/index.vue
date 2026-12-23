<template>
	<ZslPage :items="breadcrumbItems">
		<DataState
			:pending="result.fetching.value"
			:error="result.error.value?.message"
			:empty="!result.fetching.value && !round"
			v-bind="stateLabels"
			class="space-y-6"
		>
			<template #pending>
				<SharedDetailPreview
					v-if="transitionPreview"
					entity="zsl-round"
					:entity-id="transitionId"
					:preview="transitionPreview"
				/>
				<ShowcaseHeaderSkeleton context :actions="1" v-else />
			</template>
			<template v-if="round">
				<ZslShowcase
					:title="round.name"
					:context="roundContext"
					:image-url="round.zslLevels.nodes[0]?.level?.levelItems.nodes[0]?.imageUrl"
					:shared-transition="{ entity: 'zsl-round', id: transitionId }"
				>
					<template #facts>
						<ShowcaseFact :label="t('zsl.competitors')">{{
							competitorCount
						}}</ShowcaseFact>
						<ShowcaseFact v-if="round.eventDate" :label="t('zsl.playedOn')"
							><NuxtTime :datetime="String(round.eventDate)" date-style="medium"
						/></ShowcaseFact>
					</template>
					<template #actions>
						<ContestLinks
							:round-ids="[round.id]"
							:season-id="parsedSeasonId"
							:current-round-id="round.id"
							show-round-results
						/>
					</template>
				</ZslShowcase>
				<ZslPodium :standings="podium" :supporters="supporters" />
				<section>
					<SectionHeader :title="t('zsl.levels')" />
					<ZslLevelGrid
						:levels="round.zslLevels.nodes"
						:link="levelLink"
						:level-label="t('common.level')"
						:results-label="t('zsl.viewResults')"
						:transition-scope="`zsl-levels-${parsedSeasonId}-${parsedRoundNumber}`"
					/>
				</section>
				<section>
					<SectionHeader :title="t('zsl.standings')" />
					<DataState
						v-slot="{ pending }"
						render-pending
						:pending="
							pagination.isInitialPending(
								standingsResult.fetching.value,
								standings.length,
							)
						"
						:error="standingsResult.error.value?.message"
						:empty="standings.length === 0"
						v-bind="stateLabels"
					>
						<ZslStandingsTable
							:supporters="supporters"
							:pending="pending"
							:standings="standings"
							:viewer-user-id="viewerId"
							show-levels-played
							:labels="tableLabels"
						/>
					</DataState>
					<CursorPagination
						class="mt-4"
						:page="page"
						:can-go-previous="pagination.canGoPrevious(page)"
						:can-go-next="pagination.canGoNext(page)"
						:pending="standingsResult.fetching.value"
						v-bind="paginationLabels"
						@first="pagination.first()"
						@previous="pagination.previous(page)"
						@next="pagination.next(page)"
						@last="pagination.last()"
					/>
				</section>
			</template>
		</DataState>
	</ZslPage>
</template>

<script setup lang="ts">
const route = useRoute('super-league-seasonSlug-roundSlug')
const { t } = useAppI18n()
const session = useSessionStore()
const viewerId = computed(() => session.user?.id)
const parsedSeasonId = parseSuperLeagueSlug(route.params.seasonSlug, 'season')
const parsedRoundNumber = parseSuperLeagueSlug(route.params.roundSlug, 'round')
if (parsedSeasonId === null || parsedRoundNumber === null) {
	throw createError({ statusCode: 404, statusMessage: t('zsl.notFound') })
}
defineOgImage('SuperLeagueRound.takumi', {
	slug: `season-${parsedSeasonId}/round-${parsedRoundNumber}`,
})
const seasonId = computed(() => parsedSeasonId)
const roundNumber = computed(() => parsedRoundNumber)
const transitionId = `${parsedSeasonId}:${parsedRoundNumber}`
const transition = useSharedViewTransition()
const transitionPreview = computed(() => transition.preview('zsl-round', transitionId))
const {
	competitorCount,
	page,
	pagination,
	podium,
	prefetch,
	result,
	round,
	standings,
	standingsResult,
} = useZslRound(seasonId, roundNumber, viewerId)

watchEffect(() => {
	if (result.fetching.value || result.data.value === undefined) return
	if (!round.value) {
		showError(createError({ statusCode: 404, statusMessage: t('zsl.notFound') }))
	}
})
const levelLink = (levelId: number) =>
	superLeagueLevelPath(seasonId.value, roundNumber.value, levelId)
const roundContext = computed(() =>
	[round.value?.season?.name, t('zsl.roundNumber', { round: parsedRoundNumber })]
		.filter(Boolean)
		.join(', '),
)
const breadcrumbItems = computed(() => [
	{ label: t('zsl.seasons'), to: '/super-league' },
	{
		label: round.value?.season?.name ?? t('zsl.season'),
		to: superLeagueSeasonPath(seasonId.value),
	},
	{ label: t('zsl.roundNumber', { round: roundNumber.value }) },
])
useSeoMeta({
	title: () => round.value?.name,
	description: () => t('zsl.roundDescription'),
})
const stateLabels = computed(() => ({
	loadingLabel: t('common.loading'),
	errorTitle: t('common.error'),
	emptyTitle: t('common.empty'),
}))
const tableLabels = computed(() => ({
	position: t('common.rank'),
	player: t('common.user'),
	time: t('common.time'),
	delta: t('common.delta'),
	points: t('common.points'),
	levelsPlayed: t('zsl.levelsPlayed'),
	openPlayer: t('auth.profile'),
	unknown: t('zsl.unknown'),
	yourStanding: t('zsl.yourStanding'),
	emptyValue: t('common.unavailable'),
}))
const paginationLabels = computed(() => ({
	label: t('common.pagination'),
	loadingLabel: t('common.loading'),
	firstLabel: t('common.first'),
	previousLabel: t('common.previous'),
	nextLabel: t('common.next'),
	lastLabel: t('common.last'),
}))

const { supporters } = useSupporterBadges()

await prefetch()
</script>
