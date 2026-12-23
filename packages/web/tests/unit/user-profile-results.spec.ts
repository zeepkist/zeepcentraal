import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { resolveRecordPbOrWr } from '../../app/utils/levelRecordRows'

const resultsQuery = readFileSync(
	new URL('../../../graphql/documents/web/queries/userResults.graphql', import.meta.url),
	'utf8',
)
const contributionsQuery = readFileSync(
	new URL('../../../graphql/documents/web/queries/userContributions.graphql', import.meta.url),
	'utf8',
)
const composable = readFileSync(
	new URL('../../app/composables/useUserResults.ts', import.meta.url),
	'utf8',
)
const section = readFileSync(
	new URL('../../app/components/user/UserResultsSection.vue', import.meta.url),
	'utf8',
)
const table = readFileSync(
	new URL('../../app/components/record/RecordHistoryTable.vue', import.meta.url),
	'utf8',
)
const statusBadge = readFileSync(
	new URL('../../app/components/record/RecordStatusBadge.vue', import.meta.url),
	'utf8',
)
const page = readFileSync(
	new URL('../../app/pages/user/[steamid].vue', import.meta.url),
	'utf8',
).replaceAll('<Lazy', '<')

describe('user profile record results', () => {
	it('keeps personal best filters inclusive of world records', () => {
		expect(composable).toContain('personalBestGlobalsExist: true')
		expect(composable).not.toContain('worldRecordGlobalsExist: false')
		expect(composable).not.toContain('levelPosition: { greaterThan: 1 }')
		expect(composable).toContain("node.levelPosition === 1 ? 'world-record' : 'personal-best'")
	})

	it('uses deterministic valuable and recent ordering', () => {
		expect(contributionsQuery).toContain('$orderBy: [UserPointContributionsOrderBy!]!')
		expect(contributionsQuery).toContain('orderBy: $orderBy')
		expect(composable).toContain("['PLAYER_DECAYED_POINTS_DESC', 'RECORD_ID_DESC']")
		expect(composable).toContain("['LEVEL_POINTS_DESC', 'RECORD_ID_DESC']")
		expect(resultsQuery).toContain('orderBy: [DATE_CREATED_DESC, ID_DESC]')
		expect(composable).toContain('useCursorPagination(25,')
		expect(composable).toContain("const defaultSort = 'valuable-pbs'")
	})

	it('loads current PB and WR relations with WR precedence', () => {
		expect(resultsQuery).toContain('personalBestGlobals(first: 0)')
		expect(resultsQuery).toContain('worldRecordGlobals(first: 0)')
		expect(
			resolveRecordPbOrWr({
				personalBestGlobals: { totalCount: 1 },
				worldRecordGlobals: { totalCount: 1 },
			}),
		).toBe('world-record')
		expect(
			resolveRecordPbOrWr({
				personalBestGlobals: { totalCount: 1 },
				worldRecordGlobals: { totalCount: 0 },
			}),
		).toBe('personal-best')
		expect(
			resolveRecordPbOrWr({
				personalBestGlobals: { totalCount: 0 },
				worldRecordGlobals: { totalCount: 0 },
			}),
		).toBeNull()
	})

	it('reuses RecordHistoryTable with level and rank-first presentation', () => {
		expect(section).toContain('<RecordHistoryTable')
		expect(section).toContain('rank-first')
		expect(section).toContain('show-level')
		expect(section).not.toContain('show-player')
		expect(table).toContain('rankFirst')
		expect(table).toContain('<RecordStatusBadge')
		expect(statusBadge).toContain("status === 'world-record'")
		expect(statusBadge).toContain("status === 'personal-best'")
		expect(statusBadge).toContain('bg-purple-500/15')
	})

	it('aligns selectors and renders PB/recent results full-width', () => {
		expect(section).toContain('<SectionHeader')
		expect(section).toContain('i-tabler-arrows-sort')
		expect(section).toContain(':icon="IconAward"')
		expect(section).toContain('class="w-48 min-w-0"')
		expect(page).not.toContain('xl:grid-cols-2 xl:items-start')
		expect(page).toContain('<div class="space-y-8 lg:space-y-10">')
		expect(page).toContain('id="profile-personal-bests"')
		expect(page).toContain('id="profile-recent"')
		expect(page).toContain('status-mode="none"')
		expect(page).toContain('status-mode="world-record-only"')
		expect(page).toContain('status-mode="all"')
		expect(page).toContain("value: 'latest' as const")
		expect(page).toContain("value: 'valuable-pbs' as const")
		expect(page).toContain("value: 'valuable-levels' as const")
	})

	it('maps complete contribution points and resolves missing current PB ranks', () => {
		expect(resultsQuery).toContain('levelPoints {')
		expect(resultsQuery).toContain('points')
		expect(composable).toContain('levelPosition: contribution?.levelPosition')
		expect(composable).toContain('contributionRank: contribution?.contributionRank')
		expect(composable).toContain('levelDecayedPoints: contribution?.levelDecayedPoints')
		expect(composable).toContain('playerDecayedPoints: contribution?.playerDecayedPoints')
		expect(composable).toContain('calculateDecayMultiplier(')
		expect(composable).toContain('useRecordRankFallback(wrRowsSource)')
		expect(composable).toContain('useRecordRankFallback(pbRowsSource)')
		expect(composable).toContain('useRecordRankFallback(recentRowsSource)')
	})

	it('retains resolved rows while replacement queries fetch', () => {
		expect(composable).toContain('function retainRows(')
		expect(composable).toContain('if (ready) retained.value = nextRows')
		expect(composable).toContain("{ immediate: true, flush: 'sync' }")
		expect(composable).toContain('!toValue(active)')
		expect(composable).not.toContain('wrResult.value.executeQuery()')
		expect(section).toContain(':pending="pending && records.length === 0"')
		expect(section).toContain(':pending="pending"')
		expect(section).toContain('v-if="records.length > 0"')
		expect(page).toContain('data.wrResult.value.fetching.value')
	})
})
