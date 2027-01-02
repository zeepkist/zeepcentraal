import { useQuery } from '@urql/vue'
import {
	Zc_DashboardCriticalDocument,
	Zc_DashboardHeroSummaryDocument,
	Zc_DashboardHotLevelsDocument,
	type Zc_DashboardStatisticsQuery,
	Zc_DashboardTelemetrySummaryDocument,
	Zc_DashboardViewerLevelsDocument,
} from '@zeepkist/graphql/generated'
import type { Ref } from 'vue'

import type { LevelSummary, SteamNewsItem } from '~/types/app'
import { getDashboardLevelWindows, getDashboardMetricWindows } from '~/utils/dashboardMetrics'
import { type LevelSummarySource, mapLevelSummary } from '~/utils/levelSummary'
import { mapTournamentFeature } from '~/utils/tournament'

function mapLevel(level?: LevelSummarySource | null) {
	return level ? mapLevelSummary(level, level.periodRecords?.totalCount) : null
}

export function useDashboard(viewerId: Ref<number | undefined>) {
	const ssrMetricWindows = useState('dashboard-metric-windows', () => getDashboardMetricWindows())
	const tournamentNow = useState('dashboard-tournament-now', () => new Date().toISOString())
	const metricsQuery = useGlobalMetrics()
	const levelWindows = useState('dashboard-level-windows', () => getDashboardLevelWindows())
	onMounted(() => {
		levelWindows.value = getDashboardLevelWindows()
	})

	const hotLevelsPrefetch = useViewportPrefetch()
	const popularLevelsPrefetch = useViewportPrefetch()
	const viewerPrefetch = useViewportPrefetch()
	const statisticsPrefetch = useViewportPrefetch()
	const newsPrefetch = useViewportPrefetch()

	const criticalQuery = useQuery({
		query: Zc_DashboardCriticalDocument,
		variables: computed(() => ({
			daySince: ssrMetricWindows.value.daySince,
			now: tournamentNow.value,
			viewerId: viewerId.value ?? 0,
			includeViewer: viewerId.value !== undefined,
		})),
	})
	const hotLevelsQuery = useQuery({
		query: Zc_DashboardHotLevelsDocument,
		variables: computed(() => ({
			since: levelWindows.value.weekSince,
			viewerId: viewerId.value ?? 0,
			includeViewer: viewerId.value !== undefined,
		})),
		pause: computed(() => import.meta.server || !hotLevelsPrefetch.active.value),
	})
	const popularLevelsQuery = useQuery({
		query: Zc_DashboardHotLevelsDocument,
		variables: computed(() => ({
			since: levelWindows.value.rollingMonthSince,
			viewerId: viewerId.value ?? 0,
			includeViewer: viewerId.value !== undefined,
		})),
		pause: computed(() => import.meta.server || !popularLevelsPrefetch.active.value),
	})
	const viewerQuery = useQuery({
		query: Zc_DashboardHeroSummaryDocument,
		variables: computed(() => ({ id: viewerId.value ?? 0 })),
		pause: computed(() => viewerId.value === undefined),
	})
	const latestSeason = computed(() => viewerQuery.data.value?.zslSeasons?.nodes[0])
	const viewerLevelsQuery = useQuery({
		query: Zc_DashboardViewerLevelsDocument,
		variables: computed(() => ({
			id: viewerId.value ?? 0,
			viewerId: viewerId.value ?? 0,
			includeViewer: viewerId.value !== undefined,
		})),
		pause: computed(
			() =>
				import.meta.server || viewerId.value === undefined || !viewerPrefetch.active.value,
		),
	})
	const statisticsQuery = useQuery({
		query: Zc_DashboardTelemetrySummaryDocument,
		variables: computed(() => ({
			daySince: ssrMetricWindows.value.daySince,
			monthSince: ssrMetricWindows.value.monthSince,
		})),
		pause: computed(() => import.meta.server || !statisticsPrefetch.active.value),
	})
	const news = useFetch<SteamNewsItem[]>('/api/steam-news', {
		default: () => [],
		immediate: false,
		server: false,
	})
	watch(
		newsPrefetch.active,
		(active) => {
			if (active) void news.execute()
		},
		{ immediate: true },
	)

	const metrics = metricsQuery.data
	const metricMonthSince = computed(
		() => metrics.value?.monthStart ?? ssrMetricWindows.value.monthSince,
	)

	const viewer = computed(() => viewerQuery.data.value?.user)
	const viewerStanding = computed(() => latestSeason.value?.zslSeasonResults.nodes[0])
	const activeTournaments = computed(() =>
		[
			criticalQuery.data.value?.activeDailyTournament?.nodes[0],
			criticalQuery.data.value?.activeWeeklyTournament?.nodes[0],
			criticalQuery.data.value?.activeMonthlyTournament?.nodes[0],
		]
			.map(mapTournamentFeature)
			.filter((tournament) => tournament !== null),
	)
	const trendingLevels = computed(
		() =>
			(criticalQuery.data.value?.trendingLevels?.nodes ?? [])
				.map(mapLevel)
				.filter(Boolean) as LevelSummary[],
	)
	const hotLevels = computed(
		() =>
			(hotLevelsQuery.data.value?.levels?.nodes ?? [])
				.map(mapLevel)
				.filter(Boolean) as LevelSummary[],
	)
	const popularLevels = computed(
		() =>
			(popularLevelsQuery.data.value?.levels?.nodes ?? [])
				.map(mapLevel)
				.filter(Boolean) as LevelSummary[],
	)
	const viewerLevelsData = computed(() => viewerLevelsQuery.data.value?.user)
	const viewerLevels = computed(
		() =>
			(viewerLevelsData.value?.levelItems.nodes ?? [])
				.map((item) =>
					item.level ? mapLevel({ ...item.level, levelItems: { nodes: [item] } }) : null,
				)
				.filter(Boolean) as LevelSummary[],
	)

	async function prefetchCritical() {
		if (!import.meta.server) return
		if (viewerId.value === undefined) {
			await Promise.all([criticalQuery, metricsQuery])
			return
		}
		await Promise.all([criticalQuery, viewerQuery, metricsQuery])
	}

	return {
		activeTournaments,
		criticalQuery,
		latestSeason,
		hotLevelsActive: hotLevelsPrefetch.active,
		hotLevelsQuery,
		hotLevelsTarget: hotLevelsPrefetch.target,
		metricMonthSince,
		metrics,
		metricsError: metricsQuery.error,
		hotLevels,
		news,
		newsActive: newsPrefetch.active,
		newsTarget: newsPrefetch.target,
		popularLevels,
		popularLevelsActive: popularLevelsPrefetch.active,
		popularLevelsQuery,
		popularLevelsTarget: popularLevelsPrefetch.target,
		prefetchCritical,
		statistics: computed(() => {
			const summary = statisticsQuery.data.value?.dashboardTelemetrySummary
			return summary ? (JSON.parse(summary) as Zc_DashboardStatisticsQuery) : undefined
		}),
		statisticsActive: statisticsPrefetch.active,
		statisticsQuery,
		statisticsTarget: statisticsPrefetch.target,
		trendingLevels,
		viewer,
		viewerActive: viewerPrefetch.active,
		viewerLevelsQuery,
		viewerStanding,
		viewerLevels,
		viewerQuery,
		viewerTarget: viewerPrefetch.target,
	}
}
