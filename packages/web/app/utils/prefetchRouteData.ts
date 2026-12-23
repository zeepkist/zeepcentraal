import type { Client } from '@urql/vue'
import {
	Zc_AdventureLeaderboardDocument,
	Zc_AdventureSeriesCountsDocument,
	Zc_AdventureSeriesDocument,
	Zc_LevelDetailDocument,
	Zc_RecordDetailSummaryDocument,
	Zc_TournamentSeasonsDocument,
	Zc_TrackTournamentDetailDocument,
	Zc_TrackTournamentIndexDocument,
	Zc_TrackTournamentOverallDocument,
	Zc_UserProfileDocument,
	Zc_WorkshopDetailDocument,
	Zc_WorkshopLevelsDocument,
	Zc_ZslLevelDocument,
	Zc_ZslLevelResultsDocument,
	Zc_ZslRoundBySeasonAndNumberDocument,
	Zc_ZslRoundResultsDocument,
	Zc_ZslSeasonDocument,
	Zc_ZslSeasonResultsDocument,
} from '@zeepkist/graphql/generated'
import type { RouteLocationResolved } from 'vue-router'

import { getRouteCursorVariables } from '~/composables/useCursorPagination'
import { ZslSeasonsShowcaseDocument } from '~/graphql/zslRoundCovers'
import type { TrackTournamentType } from '~/types/tournament'
import { ADVENTURE_SERIES, findAdventureSeries } from '~/utils/adventureSeries'
import { parseSuperLeagueSlug } from '~/utils/superLeagueRoutes'
import { parseTournamentSeason, tournamentSeasons } from '~/utils/tournamentSeason'
import { isWorkshopId } from '~/utils/workshop'

const tournamentTypes = new Map<string, TrackTournamentType>([
	['totd', 2],
	['totw', 0],
	['totm', 1],
])

// Warm the existing URQL cache using the same documents and variables as route setup.
export async function prefetchRouteData(
	client: Client,
	route: RouteLocationResolved,
	userId?: number,
) {
	const [, section, slug, roundSlug, levelSlug, extra] = route.path.replace(/\/$/, '').split('/')
	if (extra || (section !== 'super-league' && roundSlug && slug !== 'overall')) return
	const viewer = { viewerId: userId ?? 0, includeViewer: userId !== undefined }
	const cursor = (size: number, namespace = '') =>
		getRouteCursorVariables(route.query, size, namespace)

	switch (section) {
		case 'user':
			if (slug && /^\d+$/.test(slug)) {
				await client.query(Zc_UserProfileDocument, { steamId: slug }).toPromise()
			}
			return
		case 'level':
			if (slug && /^[\da-f]{32}$/i.test(slug)) {
				const now = useState(`level-tournament-now:${slug}`, () =>
					new Date().toISOString(),
				).value
				await client
					.query(Zc_LevelDetailDocument, { xxHash: slug, now, ...viewer })
					.toPromise()
			}
			return
		case 'record':
			if (slug && /^\d+$/.test(slug) && Number(slug) <= 2147483647) {
				await client
					.query(Zc_RecordDetailSummaryDocument, { recordId: Number(slug) })
					.toPromise()
			}
			return
		case 'workshop':
			if (slug && isWorkshopId(slug)) {
				const result = await client
					.query(Zc_WorkshopDetailDocument, { workshopId: slug })
					.toPromise()
				if (result.data?.workshopItem) {
					await client
						.query(Zc_WorkshopLevelsDocument, {
							workshopId: slug,
							...viewer,
							...cursor(24, 'levels'),
						})
						.toPromise()
				}
			}
			return
		case 'adventure': {
			const series = findAdventureSeries(slug)
			if (slug && !series) return
			const coverNames = ADVENTURE_SERIES.map(({ prefix }) => `${prefix}01`)
			await Promise.all([
				client
					.query(Zc_AdventureLeaderboardDocument, {
						series: series?.slug ?? null,
						...viewer,
						...cursor(50, 'adventure'),
					})
					.toPromise(),
				client.query(Zc_AdventureSeriesCountsDocument, { coverNames }).toPromise(),
				series &&
					client
						.query(Zc_AdventureSeriesDocument, {
							series: series.slug,
							prefix: series.prefix,
							...viewer,
						})
						.toPromise(),
			])
			return
		}
		case 'super-league': {
			if (!slug) {
				const page = cursor(12)
				const includeLatest = Boolean(page.after || page.before || page.last !== undefined)
				await client
					.query(ZslSeasonsShowcaseDocument, { ...page, includeLatest })
					.toPromise()
				return
			}
			const seasonId = parseSuperLeagueSlug(slug, 'season')
			if (!seasonId) return
			if (!roundSlug) {
				await Promise.all([
					client.query(Zc_ZslSeasonDocument, { id: seasonId }).toPromise(),
					client
						.query(Zc_ZslSeasonResultsDocument, {
							id: seasonId,
							...viewer,
							...cursor(25, 'season'),
						})
						.toPromise(),
				])
				return
			}
			const round = parseSuperLeagueSlug(roundSlug, 'round')
			if (!round) return
			if (!levelSlug) {
				await Promise.all([
					client
						.query(Zc_ZslRoundBySeasonAndNumberDocument, { seasonId, round })
						.toPromise(),
					client
						.query(Zc_ZslRoundResultsDocument, {
							seasonId,
							round,
							...viewer,
							...cursor(25, 'round'),
						})
						.toPromise(),
				])
				return
			}
			const id = parseSuperLeagueSlug(levelSlug, 'level')
			if (id) {
				await Promise.all([
					client.query(Zc_ZslLevelDocument, { id }).toPromise(),
					client
						.query(Zc_ZslLevelResultsDocument, {
							id,
							...viewer,
							...cursor(25, 'level'),
						})
						.toPromise(),
				])
			}
			return
		}
	}

	const type = tournamentTypes.get(section ?? '')
	if (type === undefined) return
	if (slug === 'overall') {
		let season = roundSlug ? parseTournamentSeason(type, roundSlug) : undefined
		if (!roundSlug) {
			const now = new Date().toISOString()
			const { data } = await client
				.query(Zc_TournamentSeasonsDocument, { type, now })
				.toPromise()
			if (data) season = tournamentSeasons(type, now, data)[0]
		}
		if (!season) return
		const start = season.start.toISOString()
		await client
			.query(Zc_TrackTournamentOverallDocument, {
				type,
				start,
				...viewer,
				...cursor(50, 'overall'),
			})
			.toPromise()
		return
	}
	const standings = cursor(50, 'standings')
	if (slug && slug !== 'archive') {
		await client
			.query(Zc_TrackTournamentDetailDocument, { type, slug, ...viewer, ...standings })
			.toPromise()
		return
	}
	const now = useState(`track-tournament-index-now:${type}`, () => new Date().toISOString()).value
	const result = await client
		.query(Zc_TrackTournamentIndexDocument, { type, now, ...cursor(12, 'history') })
		.toPromise()
	const activeSlug = result.data?.active?.nodes[0]?.slug
	if (!slug && activeSlug) {
		await client
			.query(Zc_TrackTournamentDetailDocument, {
				type,
				slug: activeSlug,
				...viewer,
				...standings,
			})
			.toPromise()
	}
}
