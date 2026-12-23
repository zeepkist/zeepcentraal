<template>
	<ZslPage :items="[{ label: t('zsl.seasons') }]">
		<ZslShowcase
			v-if="latest"
			:title="t('pages.zsl.title')"
			:context="t('zsl.currentSeason', { season: latest.name })"
			:image-url="
				latest.coverRound.nodes[0]?.zslLevels.nodes[0]?.level?.levelItems.nodes[0]?.imageUrl
			"
		>
			<template #facts>
				<ShowcaseFact :label="t('zsl.seasonDates')">
					<NuxtTime :datetime="String(latest.startDate)" date-style="medium" />
					<span aria-hidden="true"> – </span>
					<NuxtTime :datetime="String(latest.endDate)" date-style="medium" />
				</ShowcaseFact>
				<ShowcaseFact :label="t('zsl.competitors')">{{
					latest.zslSeasonResults.totalCount
				}}</ShowcaseFact>
			</template>
			<template #actions>
				<UButton :to="superLeagueSeasonPath(latest.id)" icon="i-tabler-trophy">{{
					t('zsl.viewSeason', { season: latest.name })
				}}</UButton>
			</template>
		</ZslShowcase>
		<ShowcaseHeaderSkeleton v-else-if="result.fetching.value" context :actions="1" />
		<ContestLinks section />
		<SectionHeader :title="t('zsl.seasons')" />
		<DataState
			v-slot="{ pending }"
			render-pending
			:pending="pagination.isInitialPending(result.fetching.value, seasons.length)"
			:error="result.error.value?.message"
			:empty="seasons.length === 0"
			v-bind="stateLabels"
		>
			<ZslSeasonGrid
				:pending="pending"
				:seasons="seasons"
				:rounds-label="roundsLabel"
				:competitors-label="competitorsLabel"
				transition-scope="zsl-seasons"
			/>
		</DataState>
		<CursorPagination
			:page="page"
			:can-go-previous="pagination.canGoPrevious(page)"
			:can-go-next="pagination.canGoNext(page)"
			:pending="result.fetching.value"
			v-bind="paginationLabels"
			@first="pagination.first()"
			@previous="pagination.previous(page)"
			@next="pagination.next(page)"
			@last="pagination.last()"
		/>
	</ZslPage>
</template>
<script setup lang="ts">
usePageSeo('zsl')
defineOgImage('SuperLeague.takumi', { slug: 'super-league' }, { cacheMaxAgeSeconds: 604_800 })
const { t } = useAppI18n()
const { latest, page, pagination, result, seasons } = useZslSeasons()

useDiscordComponentEmbed(() => ({
	title: t('pages.zsl.seo.title'),
	rows: result.error.value
		? undefined
		: seasons.value.slice(0, 3).map((season) => ({
				name: season.name,
				url: superLeagueSeasonPath(season.id),
				value: `${season.zslSeasonResults.totalCount} competitors`,
			})),
	links: [
		{ label: 'Vote', url: '/super-league/vote' },
		{ label: 'Submit level', url: '/super-league/submit-level' },
	],
}))
const roundsLabel = (count: number) => t('zsl.roundCount', { count })
const competitorsLabel = (count: number) => t('zsl.competitorCount', { count })
const stateLabels = computed(() => ({
	loadingLabel: t('common.loading'),
	errorTitle: t('common.error'),
	emptyTitle: t('common.empty'),
}))
const paginationLabels = computed(() => ({
	label: t('common.pagination'),
	loadingLabel: t('common.loading'),
	firstLabel: t('common.first'),
	previousLabel: t('common.previous'),
	nextLabel: t('common.next'),
	lastLabel: t('common.last'),
}))

if (import.meta.server) await result
</script>
