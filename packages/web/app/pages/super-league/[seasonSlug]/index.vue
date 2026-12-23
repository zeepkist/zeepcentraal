<template>
	<ZslPage :items="breadcrumbItems">
		<DataState
			:pending="result.fetching.value"
			:error="result.error.value?.message"
			:empty="!result.fetching.value && !season"
			v-bind="stateLabels"
			class="space-y-6"
		>
			<template #pending>
				<SharedDetailPreview
					v-if="transitionPreview"
					entity="zsl-season"
					:entity-id="parsedSeasonId"
					:preview="transitionPreview"
				/>
				<ShowcaseHeaderSkeleton v-else />
			</template>
			<template v-if="season">
				<ZslShowcase
					:title="season.name"
					:image-url="covers.seasons.value.get(parsedSeasonId)"
					:shared-transition="{ entity: 'zsl-season', id: parsedSeasonId }"
				>
					<template #facts>
						<ShowcaseFact :label="t('zsl.competitors')">{{
							competitorCount
						}}</ShowcaseFact>
						<ShowcaseFact :label="t('zsl.rounds')">{{
							season.zslRounds.nodes.length
						}}</ShowcaseFact>
					</template>
					<template #actions>
						<ContestLinks
							:round-ids="season.zslRounds.nodes.map((round) => round.id)"
							:season-id="parsedSeasonId"
						/>
					</template>
				</ZslShowcase>
				<ZslPodium :standings="podium" :supporters="supporters" />
				<section>
					<SectionHeader :title="t('zsl.rounds')" />
					<ZslRoundGrid
						:rounds="season.zslRounds.nodes"
						:covers="covers.rounds.value"
						:link="roundLink"
						:season-id="parsedSeasonId"
						:transition-scope="`zsl-rounds-${parsedSeasonId}`"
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
							:round-labels="roundLabels"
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
const route = useRoute('super-league-seasonSlug')
const { t } = useAppI18n()
const session = useSessionStore()
const viewerId = computed(() => session.user?.id)
const parsedSeasonId = parseSuperLeagueSlug(route.params.seasonSlug, 'season')
if (parsedSeasonId === null) {
	throw createError({ statusCode: 404, statusMessage: t('zsl.notFound') })
}
defineOgImage('SuperLeagueSeason.takumi', { slug: `season-${parsedSeasonId}` })
const id = computed(() => parsedSeasonId)
const covers = useZslRoundCovers(computed(() => [parsedSeasonId]))
const transition = useSharedViewTransition()
const transitionPreview = computed(() => transition.preview('zsl-season', parsedSeasonId))
const {
	competitorCount,
	page,
	pagination,
	podium,
	prefetch,
	result,
	season,
	standings,
	standingsResult,
} = useZslSeason(id, viewerId)

watchEffect(() => {
	if (result.fetching.value || result.data.value === undefined) return
	if (!season.value) {
		showError(createError({ statusCode: 404, statusMessage: t('zsl.notFound') }))
	}
})
const roundLink = (round: { round: number }) => superLeagueRoundPath(id.value, round.round)
const breadcrumbItems = computed(() => [
	{ label: t('zsl.seasons'), to: '/super-league' },
	{ label: season.value?.name ?? t('zsl.season') },
])
const roundLabels = computed(() =>
	Array.from({ length: 6 }, (_, index) => t('zsl.roundShort', { round: index + 1 })),
)
useSeoMeta({
	title: () => season.value?.name,
	description: () => t('zsl.seasonDescription'),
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

await Promise.all([prefetch(), import.meta.server ? covers.result : undefined])
</script>
