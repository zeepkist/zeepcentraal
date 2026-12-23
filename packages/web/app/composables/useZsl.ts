import { useQuery } from '@urql/vue'
import {
	Zc_ZslLevelDocument,
	Zc_ZslLevelResultsDocument,
	Zc_ZslRoundBySeasonAndNumberDocument,
	Zc_ZslRoundResultsDocument,
	Zc_ZslSeasonDocument,
	Zc_ZslSeasonResultsDocument,
} from '@zeepkist/graphql/generated'
import type { ComputedRef, Ref } from 'vue'

import { ZslSeasonsShowcaseDocument } from '~/graphql/zslRoundCovers'
import type { CursorPage, ZslStanding } from '~/types/app'
import { mapZslStanding, mergeViewerStanding, type ZslStandingNode } from '~/utils/zslStandings'

function pageInfo(
	info?: {
		startCursor?: unknown
		endCursor?: unknown
		hasNextPage: boolean
		hasPreviousPage: boolean
	} | null,
): CursorPage {
	return info
		? {
				startCursor: String(info.startCursor ?? '') || null,
				endCursor: String(info.endCursor ?? '') || null,
				hasNextPage: info.hasNextPage,
				hasPreviousPage: info.hasPreviousPage,
			}
		: { hasNextPage: false, hasPreviousPage: false }
}

function stageStandings(
	rows: ComputedRef<ZslStanding[]>,
	fetching: Readonly<Ref<boolean>>,
	hasData: ComputedRef<boolean>,
) {
	const snapshot = shallowRef<ZslStanding[]>([])
	const resolved = ref(false)
	watchEffect(() => {
		if (fetching.value || !hasData.value) return
		snapshot.value = rows.value
		resolved.value = true
	})
	return computed(() => (resolved.value ? snapshot.value : rows.value))
}

function stagePodium(
	edges: ComputedRef<readonly { node: ZslStandingNode }[] | undefined>,
	fetching: ComputedRef<boolean>,
) {
	return stageStandings(
		computed(
			() =>
				edges.value
					?.slice(0, 3)
					.filter(({ node }) => node.position > 0 && node.position <= 3)
					.map(({ node }) => mapZslStanding(node)) ?? [],
		),
		fetching,
		computed(() => edges.value !== undefined),
	)
}

function viewerVariables(viewerId: Ref<number | undefined>) {
	return {
		viewerId: viewerId.value ?? 0,
		includeViewer: viewerId.value !== undefined,
	}
}

export function useZslSeasons() {
	const pagination = useCursorPagination(12)
	const result = useQuery({
		query: ZslSeasonsShowcaseDocument,
		variables: computed(() => ({
			...pagination.variables.value,
			includeLatest: !pagination.isFirstPage.value,
		})),
	})
	const seasons = computed(
		() => result.data.value?.zslSeasons?.edges.map(({ node }) => node) ?? [],
	)
	const page = computed(() => pageInfo(result.data.value?.zslSeasons?.pageInfo))
	const latest = computed(() =>
		pagination.isFirstPage.value ? seasons.value[0] : result.data.value?.latest?.nodes[0],
	)
	return { latest, page, pagination, result, seasons }
}

export function useZslSeason(id: Ref<number>, viewerId: Ref<number | undefined>) {
	const pagination = useCursorPagination(25, 'season')
	const result = useQuery({
		query: Zc_ZslSeasonDocument,
		variables: computed(() => ({ id: id.value })),
	})
	const standingsResult = useQuery({
		query: Zc_ZslSeasonResultsDocument,
		variables: computed(() => ({
			id: id.value,
			...viewerVariables(viewerId),
			...pagination.variables.value,
		})),
	})
	const season = computed(() => result.data.value?.zslSeason)
	useDiscordComponentEmbed(() =>
		season.value
			? {
					title: season.value.name,
					description: 'Super League season standings',
					rows: standingsResult.error.value
						? undefined
						: standingsResult.data.value?.zslSeasonResults?.edges
								.slice(0, 3)
								.map(({ node }) => discordStandingRow(node)),
					links: [{ label: 'Seasons', url: '/super-league' }],
				}
			: undefined,
	)
	const incomingStandings = computed(() =>
		mergeViewerStanding(
			standingsResult.data.value?.zslSeasonResults?.edges.map(({ node }) =>
				mapZslStanding(node, season.value?.pointsStructure?.bestOf ?? 6),
			) ?? [],
			standingsResult.data.value?.viewerStanding?.nodes[0],
			season.value?.pointsStructure?.bestOf ?? 6,
		),
	)
	const standings = stageStandings(
		incomingStandings,
		standingsResult.fetching,
		computed(() => standingsResult.data.value?.zslSeasonResults !== undefined),
	)

	const podiumResult = useQuery({
		query: Zc_ZslSeasonResultsDocument,
		variables: computed(() => ({ id: id.value, first: 3, viewerId: 0, includeViewer: false })),
		pause: pagination.isFirstPage,
	})
	const podiumSource = computed(() =>
		pagination.isFirstPage.value ? standingsResult : podiumResult,
	)
	const podiumEdges = computed(() => podiumSource.value.data.value?.zslSeasonResults?.edges)
	const podium = stagePodium(
		podiumEdges,
		computed(() => podiumSource.value.fetching.value),
	)
	const page = computed(() => pageInfo(standingsResult.data.value?.zslSeasonResults?.pageInfo))
	const competitorCount = computed(
		() => standingsResult.data.value?.zslSeasonResults?.totalCount ?? 0,
	)
	async function prefetch() {
		if (import.meta.server)
			await Promise.all([
				result,
				standingsResult,
				...(!pagination.isFirstPage.value ? [podiumResult] : []),
			])
	}
	return {
		competitorCount,
		page,
		pagination,
		podium,
		prefetch,
		result,
		season,
		standings,
		standingsResult,
	}
}

export function useZslRound(
	seasonId: Ref<number>,
	roundNumber: Ref<number>,
	viewerId: Ref<number | undefined>,
) {
	const pagination = useCursorPagination(25, 'round')
	const result = useQuery({
		query: Zc_ZslRoundBySeasonAndNumberDocument,
		variables: computed(() => ({
			seasonId: seasonId.value,
			round: roundNumber.value,
		})),
	})
	const round = computed(() => result.data.value?.zslRounds?.nodes[0])
	const standingsResult = useQuery({
		query: Zc_ZslRoundResultsDocument,
		variables: computed(() => ({
			seasonId: seasonId.value,
			round: roundNumber.value,
			...viewerVariables(viewerId),
			...pagination.variables.value,
		})),
	})
	const incomingStandings = computed(() =>
		mergeViewerStanding(
			standingsResult.data.value?.zslRoundResults?.edges.map(({ node }) =>
				mapZslStanding(node),
			) ?? [],
			standingsResult.data.value?.viewerStanding?.nodes[0],
		),
	)
	useDiscordComponentEmbed(() =>
		round.value
			? {
					title: `${round.value.name} | ${round.value.season?.name ?? 'Super League'}`,
					rows: standingsResult.error.value
						? undefined
						: standingsResult.data.value?.zslRoundResults?.edges
								.slice(0, 3)
								.map(({ node }) => discordStandingRow(node)),
					links: [
						{ label: 'Season standings', url: superLeagueSeasonPath(seasonId.value) },
						{
							label: 'Vote results',
							url: `${superLeagueRoundPath(seasonId.value, roundNumber.value)}/votes`,
						},
					],
				}
			: undefined,
	)
	const standings = stageStandings(
		incomingStandings,
		standingsResult.fetching,
		computed(() => standingsResult.data.value?.zslRoundResults !== undefined),
	)

	const podiumResult = useQuery({
		query: Zc_ZslRoundResultsDocument,
		variables: computed(() => ({
			seasonId: seasonId.value,
			round: roundNumber.value,
			first: 3,
			viewerId: 0,
			includeViewer: false,
		})),
		pause: pagination.isFirstPage,
	})
	const podiumSource = computed(() =>
		pagination.isFirstPage.value ? standingsResult : podiumResult,
	)
	const podiumEdges = computed(() => podiumSource.value.data.value?.zslRoundResults?.edges)
	const podium = stagePodium(
		podiumEdges,
		computed(() => podiumSource.value.fetching.value),
	)
	const page = computed(() => pageInfo(standingsResult.data.value?.zslRoundResults?.pageInfo))
	const competitorCount = computed(
		() => standingsResult.data.value?.zslRoundResults?.totalCount ?? 0,
	)
	async function prefetch() {
		if (import.meta.server)
			await Promise.all([
				result,
				standingsResult,
				...(!pagination.isFirstPage.value ? [podiumResult] : []),
			])
	}
	return {
		competitorCount,
		page,
		pagination,
		podium,
		prefetch,
		result,
		round,
		standings,
		standingsResult,
	}
}

export function useZslLevel(id: Ref<number>, viewerId: Ref<number | undefined>) {
	const pagination = useCursorPagination(25, 'level')
	const result = useQuery({
		query: Zc_ZslLevelDocument,
		variables: computed(() => ({ id: id.value })),
	})
	const standingsResult = useQuery({
		query: Zc_ZslLevelResultsDocument,
		variables: computed(() => ({
			id: id.value,
			...viewerVariables(viewerId),
			...pagination.variables.value,
		})),
	})
	const level = computed(() => result.data.value?.zslLevel)
	useDiscordComponentEmbed(() => {
		const entry = level.value
		if (!entry) return
		const item = entry.level?.levelItems.nodes[0]
		return {
			title: `${item?.name ?? 'Level'} | ${entry.round?.name ?? 'Super League'}`,
			image: item?.imageUrl,
			rows: standingsResult.error.value
				? undefined
				: standingsResult.data.value?.zslLevelResults?.edges
						.slice(0, 3)
						.map(({ node }) => discordStandingRow(node)),
			links: [
				...(entry.level
					? [{ label: 'View level', url: `/level/${entry.level.xxHash}` }]
					: []),
				...(entry.round
					? [
							{
								label: 'Round standings',
								url: superLeagueRoundPath(entry.round.seasonId, entry.round.round),
							},
							{
								label: 'Season standings',
								url: superLeagueSeasonPath(entry.round.seasonId),
							},
						]
					: []),
			],
		}
	})
	const fastestTime = computed(
		() => level.value?.zslLevelResults.aggregates?.min?.time ?? undefined,
	)
	const incomingStandings = computed(() =>
		mergeViewerStanding(
			standingsResult.data.value?.zslLevelResults?.edges.map(({ node }) =>
				mapZslStanding(node),
			) ?? [],
			standingsResult.data.value?.viewerStanding?.nodes[0],
		),
	)
	const standings = stageStandings(
		incomingStandings,
		standingsResult.fetching,
		computed(() => standingsResult.data.value?.zslLevelResults !== undefined),
	)

	const podiumResult = useQuery({
		query: Zc_ZslLevelResultsDocument,
		variables: computed(() => ({ id: id.value, first: 3, viewerId: 0, includeViewer: false })),
		pause: pagination.isFirstPage,
	})
	const podiumSource = computed(() =>
		pagination.isFirstPage.value ? standingsResult : podiumResult,
	)
	const podiumEdges = computed(() => podiumSource.value.data.value?.zslLevelResults?.edges)
	const podium = stagePodium(
		podiumEdges,
		computed(() => podiumSource.value.fetching.value),
	)
	const page = computed(() => pageInfo(standingsResult.data.value?.zslLevelResults?.pageInfo))
	const competitorCount = computed(
		() => standingsResult.data.value?.zslLevelResults?.totalCount ?? 0,
	)
	async function prefetch() {
		if (import.meta.server)
			await Promise.all([
				result,
				standingsResult,
				...(!pagination.isFirstPage.value ? [podiumResult] : []),
			])
	}
	return {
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
	}
}
