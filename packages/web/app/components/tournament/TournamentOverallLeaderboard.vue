<script setup lang="ts">
import type { TrackTournamentType } from '~/types/tournament'
import { tournamentPath } from '~/utils/tournament'
import type { TournamentSeason } from '~/utils/tournamentSeason'

const props = defineProps<{
	type: TrackTournamentType
	now: string
	season: TournamentSeason
	seasons: readonly TournamentSeason[]
}>()
const { locale, t } = useAppI18n()
const session = useSessionStore()
const viewerId = computed(() => session.user?.id)
const { standings, page, period, pagination, result, prefetch } = useTrackTournamentOverall(
	props.type,
	props.season.start.toISOString(),
	viewerId,
)
const { supporters } = useSupporterBadges()
const season = props.season
const { events, result: levels } = useTournamentSeasonLevels(props.type, season, props.now)
function titleFor(season: TournamentSeason) {
	if (props.type === 2)
		return new Intl.DateTimeFormat(locale.value, {
			month: 'long',
			year: 'numeric',
			timeZone: 'UTC',
		}).format(season.start)
	if (props.type === 0) {
		const year = { year: season.year }
		return (
			[
				t('tournaments.overall.seasons.winter', year),
				t('tournaments.overall.seasons.spring', year),
				t('tournaments.overall.seasons.summer', year),
				t('tournaments.overall.seasons.autumn', year),
			] as const
		)[season.quarter]
	}
	return new Intl.NumberFormat(locale.value, { useGrouping: false }).format(season.year)
}
const seasonTitle = computed(() => titleFor(season))
const competitorCount = computed(() => {
	const count = period.value?.standings?.totalCount
	return result.error.value || count == null
		? t('common.unavailable')
		: getNumberFormatter(locale.value).format(count)
})
const items = computed(() =>
	props.seasons.map((item) => ({ label: titleFor(item), value: item.slug })),
)
function selectSeason(slug: string) {
	return navigateTo(tournamentPath(props.type, 'overall/' + slug))
}
const date = computed(
	() => new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeZone: 'UTC' }),
)
const range = computed(() =>
	date.value.formatRange(season.start, new Date(season.end.getTime() - 1)),
)
const discordUpdatedLabel = computed(() =>
	period.value?.lastUpdatedAt
		? `${new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(new Date(String(period.value.lastUpdatedAt)))} UTC`
		: t('common.unavailable'),
)
const paginationLabels = computed(() => ({
	label: t('common.pagination'),
	loadingLabel: t('common.loading'),
	firstLabel: t('common.first'),
	previousLabel: t('common.previous'),
	nextLabel: t('common.next'),
	lastLabel: t('common.last'),
}))
useDiscordComponentEmbed(() => ({
	title: `${seasonTitle.value} | ${t('tournaments.overall.title')}`,
	description: discordUpdatedLabel.value,
	rows: result.error.value
		? undefined
		: period.value?.standings?.nodes.slice(0, 3).map(discordStandingRow),
	links: [{ label: t('tournaments.overall.currentEvent'), url: tournamentPath(props.type) }],
}))
await Promise.all([prefetch(), import.meta.server ? levels : undefined])
</script>

<template>
	<div class="space-y-6">
		<TournamentShowcaseHeader :image-url="events[0]?.level.imageUrl" :fact-columns="3">
			<ShowcaseTitle :title="seasonTitle" />
			<p class="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
				<TournamentLiveBadge v-if="events.some((event) => !event.finalizedAt)" />
				<span>{{ range }}</span>
			</p>
			<template #facts>
				<ShowcaseFact :label="t('tournaments.overall.events')">{{
					levels.error.value
						? t('common.unavailable')
						: t('tournaments.overall.completedEvents', { count: events.length })
				}}</ShowcaseFact>
				<ShowcaseFact :label="t('tournaments.competitors')">{{
					competitorCount
				}}</ShowcaseFact>
				<ShowcaseFact :label="t('tournaments.overall.updated')">
					<NuxtTime
						v-if="period?.lastUpdatedAt"
						:datetime="String(period.lastUpdatedAt)"
						date-style="medium"
						time-style="short"
					/>
					<template v-else>{{ t('common.unavailable') }}</template>
				</ShowcaseFact>
			</template>
			<template #actions>
				<UFormField
					:label="t('tournaments.overall.season')"
					orientation="horizontal"
					class="w-fit"
				>
					<USelect
						:model-value="season.slug"
						:items="items"
						@update:model-value="selectSeason"
					/>
				</UFormField>
			</template>
		</TournamentShowcaseHeader>
		<DataState
			v-slot="{ pending }"
			render-pending
			:pending="pagination.isInitialPending(result.fetching.value, standings.length)"
			:error="result.error.value?.message"
			:empty="standings.length === 0"
			:loading-label="t('common.loading')"
			:error-title="t('common.error')"
			:empty-title="t('tournaments.overall.empty')"
		>
			<TournamentOverallTable
				:pending="pending"
				:standings="standings"
				:viewer-user-id="viewerId"
				:supporters="supporters"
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
		<section class="space-y-3">
			<h2 class="text-xl font-black text-highlighted">
				{{ t('tournaments.overall.levels') }}
			</h2>
			<DataState
				v-slot="{ pending }"
				render-pending
				:pending="levels.fetching.value && !events.length"
				:error="levels.error.value?.message"
				:empty="events.length === 0"
				:loading-label="t('common.loading')"
				:error-title="t('common.error')"
				:empty-title="t('tournaments.noHistory')"
			>
				<TournamentCardGrid
					:pending="pending"
					:events="events"
					:transition-scope="`tournament-overall-${type}`"
					from-overall
				/>
			</DataState>
		</section>
	</div>
</template>
