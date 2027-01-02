import { readFileSync } from 'node:fs'

import { describe, expect, test } from 'vitest'

import {
	currentTournamentSeason,
	parseTournamentSeason,
	tournamentSeasons,
} from '../../app/utils/tournamentSeason'

function source(path: string) {
	return readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
}

describe('shared tournament web implementation', () => {
	test('keeps weekly and monthly routes as parameter-only wrappers', () => {
		for (const [root, type] of [
			['totd', 2],
			['totw', 0],
			['totm', 1],
		] as const) {
			expect(source(`app/pages/${root}/index.vue`)).toContain(
				`<TournamentIndexPage :type="${type}"`,
			)
			expect(source(`app/pages/${root}/[slug].vue`)).toContain(
				`<TournamentDetailPage :type="${type}"`,
			)
			expect(source(`app/pages/${root}/archive.vue`)).toContain(
				`<TournamentArchivePage :type="${type}"`,
			)
		}
	})

	test('lists started events newest first and keeps Past events in navigation only', () => {
		const query = source('../graphql/documents/web/queries/trackTournaments.graphql')
		const history = query.split('history: trackTournaments(')[1]?.split('edges {')[0]
		expect(history).toContain('startAt: { lessThanOrEqualTo: $now }')
		expect(history).not.toContain('endAt:')
		expect(history).toContain('orderBy: [START_AT_DESC, ID_DESC]')
		for (const page of ['IndexPage', 'DetailPage']) {
			expect(source(`app/components/tournament/Tournament${page}.vue`)).not.toContain(
				"t('tournaments.history')",
			)
		}
		expect(source('app/components/tournament/TournamentFormatNavigation.vue')).toContain(
			"t('tournaments.history')",
		)
	})

	test('uses 12-card history, 50-row leaderboards, viewer pinning, and page-one live data', () => {
		const composable = source('app/composables/useTrackTournaments.ts')
		expect(composable).toContain("useCursorPagination(12, 'history')")
		expect(composable).toContain("useCursorPagination(50, 'standings')")
		expect(composable).toContain('pagination.isFirstPage.value')
		expect(composable).toContain('pinned: true')
		expect(composable).toContain('liveEnabled.value ? live.data.value')
		expect(composable).toContain('standings.value.filter((row) => !row.pinned).slice(0, 3)')
		expect(composable).toContain('setAt: node.record?.dateCreated')
	})

	test('hides future competition UI, links root, and marks it noindex', () => {
		const event = source('app/components/tournament/TournamentEvent.vue')
		expect(event).toContain('v-if="future"')
		expect(event).toContain(':back-to="tournamentPath(type)"')
		expect(event).toContain("future.value ? 'noindex, nofollow' : 'index, follow'")
	})

	test('presents tournament dates, live remaining time, competitors, and friendly periods', () => {
		const event = source('app/components/tournament/TournamentEventHeader.vue')
		const composable = source('app/composables/useTrackTournaments.ts')
		const card = source('app/components/tournament/TournamentCard.vue')
		const query = source('../graphql/documents/web/queries/trackTournaments.graphql')
		const liveOperation = query.slice(query.indexOf('subscription ZC_TrackTournamentLive'))
		expect(event).toContain("t('tournaments.competitors')")
		expect(event).toContain('number.format(totalCount)')
		expect(event).not.toContain('number.format(tournament.participantCount)')
		expect(composable).toContain(
			'const totalCount = computed(() => connection.value?.totalCount ?? 0)',
		)
		expect(composable).toContain('pagination.isFirstPage.value')
		expect(liveOperation).toMatch(/leaderboard: trackTournamentResults[\s\S]*?totalCount/)
		expect(event).toContain(':datetime="tournament.endAt"')
		expect(event).toContain("unitDisplay: 'long'")
		expect(event).not.toContain('time-zone="UTC"')
		expect(event).toMatch(/<NuxtTime\s+:datetime="tournament.endAt"[^>]+hour="2-digit"/)
		const overall = source('app/components/tournament/TournamentOverallLeaderboard.vue')
		expect(overall).toMatch(
			/<NuxtTime[^>]+:datetime="String\(period.lastUpdatedAt\)"[^>]+time-style="short"/,
		)
		expect(event).toContain('<TournamentShowcaseHeader>')
		expect(event).toContain('<ShowcaseTitle :title="tournament.level.name" fit />')
		expect(event).not.toContain('{{ tournament.slug }}')
		expect(card).not.toContain('{{ tournament.slug }}')
		expect(query).toContain('filter: { deleted: { equalTo: false } }')
		expect(query).toContain('orderBy: [UPDATED_AT_DESC, ID_DESC]')
	})

	test('shows the formatted season total between events and last updated', () => {
		const overall = source('app/components/tournament/TournamentOverallLeaderboard.vue')
		expect(overall).toContain(':fact-columns="3"')
		expect(overall).toContain('period.value?.standings?.totalCount')
		expect(overall).toContain('getNumberFormatter(locale.value).format(count)')
		expect(overall.replace(/\s+/g, ' ')).toMatch(
			/tournaments\.overall\.events[\s\S]*?tournaments\.competitors.*>{{ competitorCount }}<\/ShowcaseFact>\s*<ShowcaseFact .*tournaments\.overall\.updated/,
		)
	})

	test('preserves responsive tournament media and transition source in both card sizes', () => {
		const media = source('app/components/tournament/TournamentCardMedia.vue')
		expect(media).toContain('data-shared-transition-source="media"')
		expect(media).toContain("featured ? 'aspect-video' : 'aspect-[2.15]'")
		expect(media).toContain("featured ? '100vw md:50vw' : '100vw sm:50vw xl:33vw'")
		expect(media).toContain('name="photo-off"')
		expect(source('app/components/tournament/TournamentCard.vue')).toContain(
			'<TournamentCardMedia',
		)
		expect(source('app/components/tournament/TournamentFeatureCard.vue')).toMatch(
			/<TournamentCardMedia[^>]*\bfeatured\b/,
		)
	})

	test('uses lightweight shared feature cards on dashboard and level detail', () => {
		const query = source('../graphql/documents/web/queries/trackTournaments.graphql')
		const dashboardQuery = source('../graphql/documents/web/queries/dashboard.graphql')
		const levelQuery = source('../graphql/documents/web/queries/levelDetail.graphql')
		const dashboard = source('app/pages/index.vue')
		const level = source('app/pages/level/[xxh128].vue')
		const card = source('app/components/tournament/TournamentFeatureCard.vue')

		expect(query).toContain('fragment ZC_TrackTournamentFeature')
		expect(query).toContain('trackTournamentResults(first: 0)')
		expect(dashboardQuery).toContain('activeDailyTournament: trackTournaments(')
		expect(dashboardQuery).toContain('activeWeeklyTournament: trackTournaments(')
		expect(dashboardQuery).toContain('activeMonthlyTournament: trackTournaments(')
		expect(dashboardQuery).toMatch(/activeWeeklyTournament: trackTournaments\(\s*first: 1/)
		expect(dashboardQuery).toMatch(/activeMonthlyTournament: trackTournaments\(\s*first: 1/)
		expect(levelQuery).toContain('first: 2')
		expect(levelQuery).toContain('startAt: { lessThanOrEqualTo: $now }')
		expect(dashboard).toContain('<TournamentFeatureCard')
		expect(dashboard).toContain('transition-scope="dashboard-active-tournaments"')
		expect(level).toContain('<TournamentFeatureCard')
		expect(level).toMatch(/:transition-scope="`level-tournaments-\$\{xxHash\}`"/)
		expect(card).toContain('tournamentPath(props.tournament.type, props.tournament.slug)')
		expect(card).toContain('formatTournamentPeriod(')
		expect(card).toContain('tournament.participantCount')
		expect(card).toContain('@click.capture="beginTransition"')
		expect(card).toContain(
			"transition.sourceStyle(transitionScope, 'tournament', transitionId, 'media')",
		)
		expect(card).toContain("entity: 'tournament'")
	})

	test('shows join instructions only for live viewers without a tournament time', () => {
		const event = source('app/components/tournament/TournamentEvent.vue')
		const composable = source('app/composables/useTrackTournaments.ts')
		const guide = source('app/components/tournament/TournamentHowToJoin.vue')
		const podiumIndex = event.indexOf('<TournamentPodium')
		const guideIndex = event.indexOf('<TournamentHowToJoin')
		const leaderboardIndex = event.indexOf('<TournamentLeaderboardTable')

		expect(podiumIndex).toBeGreaterThanOrEqual(0)
		expect(guideIndex).toBeGreaterThan(podiumIndex)
		expect(leaderboardIndex).toBeGreaterThan(guideIndex)
		expect(event).toContain('v-if="showHowToJoin"')
		expect(event).toContain('shouldShowTournamentHowTo(')
		expect(composable).toContain(
			'const hasViewerTime = computed(() => viewerNode.value !== undefined)',
		)
		expect(composable).toContain('hasViewerTime,')
		expect(guide).toContain('to="/wiki/setup-modkist"')
		expect(guide).toContain('tournamentPlaylistPath(props.type, props.slug)')
		expect(guide).toContain('%AppData%\\Zeepkist\\Playlists')
		expect(guide).toContain(':to="playlistPath"')
		expect(guide).toContain('class="flex flex-col gap-8 lg:flex-row lg:gap-14"')
		expect(guide).toContain('<ol>')
		expect(guide).not.toContain('grid')
		expect(guide).not.toContain('lg:grid-cols-2')
		expect(guide).not.toContain('rounded-2xl border border-border/70 bg-default/70 p-4')
	})

	test('preserves leaderboard click targets and tournament ghost cap', () => {
		const table = source('app/components/tournament/TournamentLeaderboardTable.vue')
		const event = source('app/components/tournament/TournamentEvent.vue')
		expect(table).toContain('const playerPath')
		expect(table).toContain('`/user/$' + '{row.steamId}`')
		expect(table).toContain('const recordPath')
		expect(table).toContain(':datetime="row.setAt"')
		expect(table).toContain("t('tournaments.delta')")
		expect(table).toContain(':delta-from="fastestTime"')
		expect(table).not.toContain('text-muted sm:table-cell')
		expect(table.replace(/\s+/g, ' ')).toContain(':show-full-date="!active" tournament')
		expect(table).toContain("t('common.set')")
		expect(event.replace(/\s+/g, ' ')).toContain('<TournamentPodium v-if="podium.length"')
		expect(event).toContain(':fastest-time="podium[0]?.time"')
		expect(source('app/utils/tournament.ts')).toContain('TOURNAMENT_GHOST_LIMIT = 200')
	})

	test('keeps loaded tournament ghosts mounted and pauses them while collapsed', () => {
		const ghost = source('app/components/tournament/TournamentGhostExplorer.vue')
		expect(ghost).toContain('v-show="workspaceOpen"')
		expect(ghost).toContain(':active="workspaceActive"')
		expect(ghost).toContain('workspaceOpen.value = true')
		expect(ghost).toContain('workspaceOpen.value = !workspaceOpen.value')
		expect(ghost).toContain("t('tournaments.ghosts.hide')")
		expect(ghost).toContain("t('tournaments.ghosts.show')")
	})

	test('queries and renders rich same-format tournament navigation on detail pages', () => {
		const query = source('../graphql/documents/web/queries/trackTournaments.graphql')
		const composable = source('app/composables/useTrackTournaments.ts')
		const event = source('app/components/tournament/TournamentEvent.vue')
		const navigation = source('app/components/tournament/TournamentNavigation.vue')
		expect(query).toContain('query ZC_TrackTournamentNavigation')
		expect(query).toContain('startAt: { lessThan: $startAt }')
		expect(query).toContain('orderBy: [START_AT_DESC, ID_DESC]')
		expect(query).toContain('startAt: { greaterThan: $startAt }')
		expect(query).toContain('orderBy: [START_AT_ASC, ID_ASC]')
		expect(query).toContain('endAt: { greaterThan: $now }')
		expect(composable).toContain('!includeNavigation || !tournament.value')
		expect(event).toContain('v-if="detailPage && navigationResult.data.value"')
		expect(navigation).toContain('<TournamentCard')
		expect(navigation).toContain(':to="tournamentPath(type)"')
		expect(navigation).toContain('tournamentPath(props.type, props.navigation.next.slug)')
	})

	test('subscribes to top 50, latest updates, and fastest valid ghosts', () => {
		const query = source('../graphql/documents/web/queries/trackTournaments.graphql')
		const composable = source('app/composables/useTrackTournaments.ts')
		expect(query).toContain('leaderboard: trackTournamentResults(\n\t\t\tfirst: 50')
		expect(query.match(/updateFeed: trackTournamentResults\(/g)).toHaveLength(2)
		expect(query.match(/orderBy: \[DATE_UPDATED_DESC, RECORD_ID_DESC\]/g)).toHaveLength(2)
		expect(query.match(/ghostFeed: trackTournamentResults\(/g)).toHaveLength(2)
		expect(query.match(/orderBy: \[TIME_ASC, RECORD_ID_ASC\]/g)).toHaveLength(2)
		expect(query.match(/recordMedia: \{ ghostUrl: \{ isNull: false \} \}/g)).toHaveLength(2)
		expect(query.match(/recordMediaExists: true/g)).toHaveLength(2)
		expect(query).toMatch(
			/updateFeed: trackTournamentResults\([\s\S]*?nodes \{\s*userId\s*recordId\s*rank\s*\}/,
		)
		expect(query).toMatch(
			/ghostFeed: trackTournamentResults\([\s\S]*?totalCount\s*nodes \{\s*\.\.\.ZC_TrackTournamentGhostStanding/,
		)
		expect(query.match(/\.\.\.ZC_TrackTournamentGhostStanding/g)).toHaveLength(2)
		expect(query.match(/\.\.\.ZC_GhostComparisonRecord/g)).toHaveLength(1)
		expect(query).toMatch(
			/fragment ZC_TrackTournamentStanding[\s\S]*?record \{\s*dateCreated\s*medal\s*\}/,
		)
		expect(composable).toContain('function mapGhostStanding')
		expect(composable).toContain('ghost: null')
		expect(composable).toContain('.map(mapGhostStanding)')
		const event = source('app/components/tournament/TournamentEvent.vue')
		expect(event).toContain(':standings="ghostStandings"')
		expect(event).toContain(':missing-count="missingGhostCount"')
		const sitemapQuery = source('../graphql/documents/web/queries/sitemap.graphql')
		expect(sitemapQuery).toContain('startAt: { lessThanOrEqualTo: $now }')
		expect(sitemapQuery).toContain('type: { in: [0, 1, 2] }')
	})

	test('downloads started tournament playlists with attachment headers', () => {
		const query = source('../graphql/documents/web/queries/tournamentPlaylist.graphql')
		const endpoint = source('server/api/tournaments/playlist.get.ts')
		const actions = source('app/components/tournament/TournamentPlaylistActions.vue')
		const event = source('app/components/tournament/TournamentEventHeader.vue')
		const index = source('app/components/tournament/TournamentIndexPage.vue')
		expect(query).toContain('filter: { deleted: { equalTo: false } }')
		expect(query).toContain('worldRecordGlobal')
		expect(query).toContain('orderBy: [START_AT_DESC, ID_DESC]')
		expect(endpoint).toContain('startAt: { lessThanOrEqualTo: new Date().toISOString() }')
		expect(endpoint).toContain("'content-disposition'")
		expect(endpoint).toContain("'content-type': 'application/json; charset=utf-8'")
		expect(endpoint).toContain('first: 1000')
		expect(actions).toContain('<UFieldGroup')
		expect(actions).toContain('<UDropdownMenu')
		expect(actions).toContain('color="primary"')
		expect(actions).toContain('tournamentPlaylistPath(props.type, props.slug)')
		expect(actions).toContain('tournamentPlaylistPath(props.type)')
		expect(actions).toContain('tournamentPlaylistPath()')
		expect(event).toContain('<TournamentPlaylistActions')
		expect(index).toMatch(
			/<div\s+v-else[\s\S]*?<TournamentPlaylistActions\s+v-if="history.length"/,
		)
	})

	test('uses UTC calendar boundaries and enables season selection', () => {
		const at = new Date('2026-12-01T00:00:00Z')
		for (const [type, start] of [
			[2, '2026-12-01'],
			[0, '2026-10-01'],
			[1, '2026-01-01'],
		] as const) {
			const season = currentTournamentSeason(type, at)
			expect(season.start.toISOString()).toBe(`${start}T00:00:00.000Z`)
			expect(season.end.toISOString()).toBe('2027-01-01T00:00:00.000Z')
		}
		const overall = source('app/components/tournament/TournamentOverallLeaderboard.vue')
		expect(overall).not.toMatch(/<USelect[^>]+disabled/)
		expect(overall).toContain('@update:model-value="selectSeason"')
		expect(overall).toContain('<TournamentCardGrid')
		expect(source('app/composables/useTrackTournamentOverall.ts')).toContain(
			'Zc_TrackTournamentOverallDocument',
		)
	})
})

test('the active start controls redirects even across the year boundary', () => {
	const now = '2027-01-01T05:59:59Z'
	const active = { nodes: [{ startAt: '2026-12-28T06:00:00Z' }] }
	const seasons = { nodes: [{ periodStart: '2026-10-01Z' }, { periodStart: '2026-07-01Z' }] }
	expect(tournamentSeasons(0, now, { active, seasons }).map((item) => item.slug)).toEqual([
		'2026-autumn',
		'2026-summer',
	])
	expect(tournamentSeasons(2, now, { active })[0].slug).toBe('2026-12')
	expect(tournamentSeasons(1, now, { active })[0].slug).toBe('2026')
	expect(
		tournamentSeasons(0, '2027-01-04T06:00:00Z', {
			active: { nodes: [{ startAt: '2027-01-04T06:00:00Z' }] },
		})[0].slug,
	).toBe('2027-winter')
	expect(parseTournamentSeason(2, '2024-02')?.end.toISOString()).toBe('2024-03-01T00:00:00.000Z')
	expect(parseTournamentSeason(2, '2024-13')).toBeUndefined()
	expect(parseTournamentSeason(0, '2024-01')).toBeUndefined()
	for (const [index, name] of ['winter', 'spring', 'summer', 'autumn'].entries()) {
		expect(parseTournamentSeason(0, '2026-' + name)?.start.getUTCMonth()).toBe(index * 3)
	}
})
