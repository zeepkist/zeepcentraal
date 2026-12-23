import { useQuery } from '@urql/vue'
import {
	Zc_OgTrackTournamentDocument,
	Zc_OgTrackTournamentIndexDocument,
	Zc_OgZslLevelDocument,
	Zc_OgZslRoundDocument,
	Zc_OgZslSeasonDocument,
} from '@zeepkist/graphql/generated'

import type { TrackTournamentType } from '~/types/tournament'
import { parseSuperLeagueSlug } from '~/utils/superLeagueRoutes'
import { formatTournamentPeriod, validTournamentSlug } from '~/utils/tournament'

export async function useOgSuperLeagueSeasonData(slug: string) {
	const id = parseSuperLeagueSlug(slug, 'season')
	if (id === null) return 'Super League'
	const result = useQuery({ query: Zc_OgZslSeasonDocument, variables: { id } })
	await result
	return result.data.value?.zslSeason?.name ?? `Season ${id}`
}

export async function useOgSuperLeagueRoundData(slug: string) {
	const [season, round, extra] = slug.split('/')
	const seasonId = parseSuperLeagueSlug(season, 'season')
	const roundNumber = parseSuperLeagueSlug(round, 'round')
	const fallback = {
		seasonName: seasonId ? `Season ${seasonId}` : 'Super League',
		roundName: 'Round',
		roundNumber,
	}
	if (seasonId === null || roundNumber === null || extra !== undefined) return fallback
	const result = useQuery({
		query: Zc_OgZslRoundDocument,
		variables: { seasonId, round: roundNumber },
	})
	await result
	const data = result.data.value?.zslRounds?.nodes[0]
	return {
		...fallback,
		seasonName: data?.season?.name ?? fallback.seasonName,
		roundName: data?.name ?? fallback.roundName,
	}
}

export async function useOgSuperLeagueLevelData(slug: string) {
	const [season, round, level, extra] = slug.split('/')
	const seasonId = parseSuperLeagueSlug(season, 'season')
	const roundNumber = parseSuperLeagueSlug(round, 'round')
	const id = parseSuperLeagueSlug(level, 'level')
	const fallback = {
		seasonName: seasonId ? `Season ${seasonId}` : 'Super League',
		roundName: 'Round',
		roundNumber,
		item: undefined,
	}
	if (seasonId === null || roundNumber === null || id === null || extra !== undefined)
		return fallback
	const result = useQuery({ query: Zc_OgZslLevelDocument, variables: { id } })
	await result
	const data = result.data.value?.zslLevel
	if (data?.round?.seasonId !== seasonId || data.round.round !== roundNumber) return fallback
	return {
		...fallback,
		seasonName: data.round.season?.name ?? fallback.seasonName,
		roundName: data.round.name ?? fallback.roundName,
		item: data.level?.publiclyVisible ? data.level.levelItems.nodes[0] : undefined,
	}
}

export async function useOgTrackTournamentData(type: TrackTournamentType, slug: string) {
	const root = type === 0 ? 'totw' : type === 2 ? 'totd' : 'totm'
	if (slug === root) {
		const result = useQuery({
			query: Zc_OgTrackTournamentIndexDocument,
			variables: { type, now: new Date().toISOString() },
		})
		await result
		const data = result.data.value
		return data?.active?.nodes[0] ?? data?.future?.nodes[0] ?? data?.history?.nodes[0]
	}
	if (!validTournamentSlug(type, slug)) return undefined
	const result = useQuery({ query: Zc_OgTrackTournamentDocument, variables: { type, slug } })
	await result
	return result.data.value?.trackTournamentByTypeAndSlug
}

export function formatOgTournamentPeriod(type: TrackTournamentType, slug: string): string {
	return formatTournamentPeriod(type, slug, 'en-GB', ({ year, week }) => `${year} Week ${week}`)
}
