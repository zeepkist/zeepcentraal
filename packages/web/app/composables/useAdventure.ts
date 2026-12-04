import { useQuery } from '@urql/vue'
import {
	type Zc_AdventureLevelCardFragment,
	Zc_AdventureSeriesCountsDocument,
	Zc_AdventureSeriesDocument,
} from '@zeepkist/graphql/generated'
import type { InjectionKey, Ref } from 'vue'
import type { LevelSummary } from '~/types/app'
import {
	ADVENTURE_SERIES,
	type AdventureSeriesSlug,
	findAdventureSeries,
	sortAdventureLevels,
} from '~/utils/adventureSeries'
import { getLevelDisplayName } from '~/utils/levelDisplay'

function mapLevel(level: Zc_AdventureLevelCardFragment): LevelSummary {
	const item = level.levelItems.nodes[0]
	return {
		id: level.id,
		xxHash: level.xxHash,
		favourited: (level.viewerFavourites?.totalCount ?? 0) > 0,
		fileUid: item?.fileUid,
		fileAuthor: item?.fileAuthor,
		name: getLevelDisplayName(item?.name, level.xxHash),
		imageUrl: item?.imageUrl,
		authorName: item?.author?.steamName,
		authorSteamId: item?.author?.steamId == null ? null : String(item.author.steamId),
		workshopId: item?.workshopId == null ? null : String(item.workshopId),
		adventure: level.adventure,
		dateCreated: String(level.dateCreated),
		points: level.levelPoints?.points,
		rating: level.levelPoints?.rating,
		recordCount: level.records.totalCount,
		personalBestCount: level.personalBestGlobals.totalCount,
		voteCount: level.votes.totalCount,
		worldRecordId: level.worldRecordGlobal?.record?.id,
		worldRecordTime: level.worldRecordGlobal?.record?.time,
		worldRecordMedal: level.worldRecordGlobal?.record?.medal,
		worldRecordAuthorName: level.worldRecordGlobal?.user?.steamName,
		worldRecordAuthorSteamId:
			level.worldRecordGlobal?.user?.steamId == null
				? null
				: String(level.worldRecordGlobal.user.steamId),
		medals: item
			? {
					author: item.validationTimeAuthor,
					gold: item.validationTimeGold,
					silver: item.validationTimeSilver,
					bronze: item.validationTimeBronze,
				}
			: null,
	}
}

export function useAdventure(
	seriesSlug: Ref<string | undefined>,
	viewerId: Ref<number | undefined>,
) {
	const selectedSeries = computed(() => findAdventureSeries(seriesSlug.value))
	const cache = shallowReactive(new Map<AdventureSeriesSlug, LevelSummary[]>())
	const queryPaused = computed(() => {
		const series = selectedSeries.value
		return series === undefined || cache.has(series.slug)
	})
	const countsQuery = useQuery({
		query: Zc_AdventureSeriesCountsDocument,
		variables: { coverNames: ADVENTURE_SERIES.map(({ prefix }) => `${prefix}01`) },
		requestPolicy: 'cache-first',
	})
	const seriesQuery = useQuery({
		query: Zc_AdventureSeriesDocument,
		variables: computed(() => ({
			series: selectedSeries.value?.slug ?? '',
			prefix: selectedSeries.value?.prefix ?? '',
			viewerId: viewerId.value ?? 0,
			includeViewer: viewerId.value !== undefined,
		})),
		pause: queryPaused,
		requestPolicy: 'cache-first',
	})

	function cacheResolvedSeries() {
		if (seriesQuery.fetching.value || seriesQuery.error.value) return
		const levelsConnection = seriesQuery.data.value?.adventureLevelMemberships
		if (!levelsConnection) return
		const slug = seriesQuery.operation.value?.variables.series
		const series = ADVENTURE_SERIES.find((entry) => entry.slug === slug)
		if (!series) return
		const levels = levelsConnection.nodes.flatMap((entry) =>
			entry.level ? [mapLevel(entry.level)] : [],
		)
		cache.set(series.slug, sortAdventureLevels(levels, series))
	}

	watch(
		[seriesQuery.data, seriesQuery.fetching, seriesQuery.error, seriesQuery.operation],
		cacheResolvedSeries,
		{ immediate: true },
	)

	const seriesCounts = computed(() => {
		const data = countsQuery.data.value?.adventureLeaderboardScopes?.nodes
		return Object.fromEntries(
			ADVENTURE_SERIES.map((series) => [
				series.slug,
				data?.find((scope) => scope.series === series.slug)?.totalLevels ?? undefined,
			]),
		) as Record<AdventureSeriesSlug, number | undefined>
	})
	const tabs = computed(() =>
		ADVENTURE_SERIES.map((series) => ({ ...series, count: seriesCounts.value[series.slug] })),
	)
	const covers = computed(() => {
		const images = countsQuery.data.value?.covers?.nodes ?? []
		return new Map(
			ADVENTURE_SERIES.map(({ slug, prefix }) => [
				slug,
				images.find((image) => image.imageUrl && image.name.toUpperCase() === `${prefix}01`)
					?.imageUrl,
			]),
		)
	})
	const levels = computed(() => {
		const series = selectedSeries.value
		return series ? (cache.get(series.slug) ?? []) : []
	})
	const selectedPending = computed(() => {
		const series = selectedSeries.value
		const operationMatches = seriesQuery.operation.value?.variables.series === series?.slug
		return Boolean(
			series &&
				!cache.has(series.slug) &&
				(!operationMatches ||
					seriesQuery.fetching.value ||
					seriesQuery.data.value === undefined),
		)
	})
	const selectedError = computed(() => {
		const series = selectedSeries.value
		if (!series || cache.has(series.slug)) return undefined
		return seriesQuery.operation.value?.variables.series === series.slug
			? seriesQuery.error.value
			: undefined
	})

	async function prefetch() {
		if (!import.meta.server) return
		await Promise.all([countsQuery, ...(selectedSeries.value ? [seriesQuery] : [])])
		cacheResolvedSeries()
	}

	return {
		countsQuery,
		covers,
		levels,
		prefetch,
		selectedError,
		selectedPending,
		selectedSeries,
		seriesCounts,
		seriesQuery,
		tabs,
	}
}

export type AdventureContext = ReturnType<typeof useAdventure>

const adventureContextKey: InjectionKey<AdventureContext> = Symbol('adventure-context')

export function provideAdventureContext(context: AdventureContext) {
	provide(adventureContextKey, context)
}

export function useAdventureContext() {
	const context = inject(adventureContextKey)
	if (!context) throw new Error('Adventure context is unavailable')
	return context
}
