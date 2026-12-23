<template>
	<ZslPage :items="breadcrumbItems">
		<DataState
			:pending="result.fetching.value"
			:error="result.error.value?.message"
			:empty="!result.fetching.value && !level"
			v-bind="stateLabels"
			class="space-y-6"
		>
			<template #pending>
				<SharedDetailPreview
					v-if="transitionPreview"
					entity="zsl-level"
					:entity-id="parsedLevelId"
					:preview="transitionPreview"
				/>
				<ShowcaseHeaderSkeleton context :actions="2" v-else />
			</template>
			<template v-if="level">
				<ZslLevelHero
					:title="levelTitle"
					:context="levelContext"
					:image-src="level.level?.levelItems.nodes[0]?.imageUrl"
					:level-url="levelUrl"
					:workshop-url="workshopUrl"
					:competitor-count="competitorCount"
					:event-date="level.round?.eventDate ? String(level.round.eventDate) : null"
					:transition-id="parsedLevelId"
					:labels="heroLabels"
				/>
				<ZslPodium :standings="podium" :supporters="supporters" />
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
							:fastest-time="fastestTime"
							:labels="tableLabels"
							show-time
							show-delta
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
const route = useRoute('super-league-seasonSlug-roundSlug-levelSlug')
const { t } = useAppI18n()
const session = useSessionStore()
const viewerId = computed(() => session.user?.id)
const parsedSeasonId = parseSuperLeagueSlug(route.params.seasonSlug, 'season')
const parsedRoundNumber = parseSuperLeagueSlug(route.params.roundSlug, 'round')
const parsedLevelId = parseSuperLeagueSlug(route.params.levelSlug, 'level')
if (parsedSeasonId === null || parsedRoundNumber === null || parsedLevelId === null) {
	throw createError({ statusCode: 404, statusMessage: t('zsl.notFound') })
}
defineOgImage('SuperLeagueLevel.takumi', {
	slug: `season-${parsedSeasonId}/round-${parsedRoundNumber}/level-${parsedLevelId}`,
})
const id = computed(() => parsedLevelId)
const transition = useSharedViewTransition()
const transitionPreview = computed(() => transition.preview('zsl-level', parsedLevelId))
const {
	competitorCount,
	fastestTime,
	level,
	page,
	pagination,
	podium,
	prefetch,
	result,
	standings,
	standingsResult,
} = useZslLevel(id, viewerId)

watchEffect(() => {
	if (result.fetching.value || result.data.value === undefined) return
	const entry = level.value
	if (
		!entry ||
		entry.round?.seasonId !== parsedSeasonId ||
		entry.round.round !== parsedRoundNumber
	) {
		showError(createError({ statusCode: 404, statusMessage: t('zsl.notFound') }))
	}
})
const levelTitle = computed(
	() => level.value?.level?.levelItems.nodes[0]?.name ?? t('common.level'),
)
const levelUrl = computed(() =>
	level.value?.level ? `/level/${level.value.level.xxHash}` : undefined,
)
const workshopUrl = computed(() =>
	steamWorkshopItemUrl(level.value?.level?.levelItems.nodes[0]?.workshopId),
)
const levelContext = computed(() =>
	t('zsl.levelContext', {
		season:
			level.value?.round?.season?.name ?? t('zsl.seasonNumber', { season: parsedSeasonId }),
		round: level.value?.round?.round ?? parsedRoundNumber,
		name: level.value?.round?.name ?? '',
	}),
)
const breadcrumbItems = computed(() => [
	{ label: t('zsl.seasons'), to: '/super-league' },
	{
		label: level.value?.round?.season?.name ?? t('zsl.season'),
		to: superLeagueSeasonPath(parsedSeasonId),
	},
	{
		label: t('zsl.roundNumber', { round: parsedRoundNumber }),
		to: superLeagueRoundPath(parsedSeasonId, parsedRoundNumber),
	},
	{ label: t('zsl.levelResults') },
])
useSeoMeta({
	title: () => level.value?.level?.levelItems.nodes[0]?.name,
	description: () => t('zsl.levelStandings'),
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
const heroLabels = computed(() => ({
	openLevel: t('zsl.openLevel'),
	workshop: t('zsl.openWorkshop'),
	competitors: t('zsl.competitors'),
	playedOn: t('zsl.playedOn'),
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
