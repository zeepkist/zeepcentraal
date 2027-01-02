import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { createDecayPercentageFormatter } from '../../app/utils/decayPercentage'
import {
	mapRecordContribution,
	normalizeRecordHistorySort,
	normalizeRecordHistoryView,
	recordHistoryFilter,
	recordHistoryOrder,
} from '../../app/utils/recordHistory'

describe('record history', () => {
	it('normalizes URL-backed views and sorts', () => {
		expect(normalizeRecordHistoryView('personal-bests')).toBe('personal-bests')
		expect(normalizeRecordHistoryView('world-records')).toBe('world-records')
		expect(normalizeRecordHistoryView('fastest')).toBe('recent')
		expect(normalizeRecordHistorySort('valuable-levels')).toBe('valuable-levels')
		expect(normalizeRecordHistorySort('valuable-pbs')).toBe('valuable-pbs')
		expect(normalizeRecordHistorySort('unknown')).toBe('latest')
	})

	it('includes world records in the personal best view', () => {
		expect(recordHistoryFilter('recent', 'latest')).toEqual({
			historyView: { equalTo: 'recent' },
		})
		expect(recordHistoryFilter('personal-bests', 'latest', 42)).toEqual({
			historyView: { equalTo: 'personal-bests' },
			userId: { equalTo: 42 },
		})
		expect(recordHistoryFilter('world-records', 'latest')).toEqual({
			historyView: { equalTo: 'world-records' },
		})
	})

	it('uses deterministic latest and contribution value ordering', () => {
		expect(recordHistoryOrder('latest')).toEqual(['DATE_CREATED_DESC', 'ID_DESC'])
		expect(recordHistoryOrder('valuable-levels')).toEqual([
			'LEVEL_POINTS_DESC',
			'DATE_CREATED_DESC',
			'ID_DESC',
		])
		expect(recordHistoryOrder('valuable-pbs')).toEqual([
			'PLAYER_DECAYED_POINTS_DESC',
			'DATE_CREATED_DESC',
			'ID_DESC',
		])
		expect(recordHistoryFilter('recent', 'valuable-levels')).toEqual({
			historyView: { equalTo: 'recent' },
			hasContribution: { equalTo: true },
		})
	})

	it('uses exact cursor page size and query-supplied ordering', () => {
		const composable = readFileSync(
			new URL('../../app/composables/useRecordHistory.ts', import.meta.url),
			'utf8',
		)
		const query = readFileSync(
			new URL(
				'../../../graphql/documents/web/queries/recordHistory.graphql',
				import.meta.url,
			),
			'utf8',
		)
		expect(composable).toContain('useCursorPagination(25, options.namespace)')
		expect(query).toContain('records(first: 0, filter: { userId: { equalTo: $id } })')
		expect(query).not.toContain('user(id: $id)')
		expect(query).toContain('$first: Int')
		expect(query).toContain('$after: Cursor')
		expect(query).toContain('$orderBy: [RecordHistoryEntriesOrderBy!]!')
		expect(query).toContain('recordHistoryEntries(')
		expect(query).toContain('orderBy: $orderBy')
		expect(query).toContain('contributionRank')
		expect(query).toContain('levelPoints')
	})

	it('maps persisted points with independent level and global decay', () => {
		const contribution = {
			levelPosition: 2,
			contributionRank: 3,
			levelPoints: 0,
			levelDecayedPoints: 0,
			playerDecayedPoints: 0,
		}
		const row = mapRecordContribution(contribution, 100)
		expect(row).toMatchObject(contribution)
		expect(row.levelDecayMultiplier).toBeCloseTo(0.985)
		expect(row.globalDecayMultiplier).toBeCloseTo(0.95 ** 2)
		expect(
			mapRecordContribution({ ...contribution, levelPosition: null }).globalDecayMultiplier,
		).toBe(row.globalDecayMultiplier)
		expect(
			mapRecordContribution({ ...contribution, contributionRank: null })
				.globalDecayMultiplier,
		).toBeUndefined()
		expect(mapRecordContribution(undefined, 100).levelPoints).toBe(100)
		for (const hasContribution of [false, null]) {
			const history = mapRecordContribution({ ...contribution, hasContribution })
			expect(history).toMatchObject(contribution)
			expect(history.levelDecayMultiplier).toBeUndefined()
			expect(history.globalDecayMultiplier).toBeUndefined()
		}
	})

	it('formats localized decay percentages with precise tooltip support', () => {
		expect(createDecayPercentageFormatter('en-GB').format(0.985)).toBe('98.5%')
		expect(createDecayPercentageFormatter('en-GB', 3, 3).format(0.985)).toBe('98.500%')
	})

	it('reserves 0% for exact zero and preserves tiny percentages in tooltips', () => {
		const percentage = createDecayPercentageFormatter('en-GB')
		expect(percentage.format(0)).toBe('0%')
		expect(percentage.format(4e-14)).toBe('< 0.1%')
		expect(percentage.format(0.00099)).toBe('< 0.1%')
		expect(percentage.format(0.001)).toBe('0.1%')
		expect(createDecayPercentageFormatter('en-GB', 20).format(4e-14)).toBe('0.000000000004%')
	})

	it('keeps fixed columns with optional status and independent row/level navigation', () => {
		const component = readFileSync(
			new URL('../../app/components/record/RecordHistoryTable.vue', import.meta.url),
			'utf8',
		)
		const cellLink = readFileSync(
			new URL('../../app/components/common/DataTableCellLink.vue', import.meta.url),
			'utf8',
		)
		expect(component).toContain('table-fixed')
		expect(component).toContain('min-w-[53rem]')
		expect(component).toContain('v-for="column in columns"')
		expect(component).toContain('getRecordHistoryColumns({')
		expect(component).toContain('showStatus: showStatus.value')
		expect(component).toContain('record.levelDecayedPoints')
		expect(component).toContain('record.playerDecayedPoints')
		expect(component).toContain(':to="levelPath(record)"')
		expect(component).toContain(':to="playerOrRecordPath(record)"')
		expect(component).toContain(':to="recordPath(record)"')
		expect(component).not.toContain('defineEmits')
		expect(component).toContain('@click.capture="beginTransition($event, record)"')
		expect(component).not.toContain('@click.prevent')
		expect(component).not.toContain('@keydown')
		expect(cellLink).toContain('<NuxtLink')
		expect(cellLink).toContain(':tabindex="focusable ? undefined : -1"')
		expect(cellLink).not.toContain('@click')
	})

	it('renders linked players globally and a personal-history action for authenticated users', () => {
		const table = readFileSync(
			new URL('../../app/components/record/RecordHistoryTable.vue', import.meta.url),
			'utf8',
		)
		const page = readFileSync(
			new URL('../../app/pages/records/index.vue', import.meta.url),
			'utf8',
		)
		expect(table).toContain("column === 'player'")
		expect(table).toContain('showPlayer?: boolean')
		expect(table).toContain('record.userSteamId')
		expect(page).toContain('<template #actions>')
		expect(page).toContain('<UButton v-if="session.user"')
		expect(page).toContain('to="/records/me"')
		expect(page).toContain('show-player')
	})

	it('shows setup prompt from explicit zero-record count state', () => {
		const composable = readFileSync(
			new URL('../../app/composables/useMyRecords.ts', import.meta.url),
			'utf8',
		)
		const page = readFileSync(
			new URL('../../app/pages/records/me.vue', import.meta.url),
			'utf8',
		)
		expect(composable).toContain('countResult.data.value?.records?.totalCount === 0')
		expect(page).toContain(':show-setup="data.hasNoRecords.value"')
		expect(page).not.toContain('data.totalRecords.value')
	})

	it('uses global record copy for shared personal history controls', () => {
		const page = readFileSync(
			new URL('../../app/pages/records/me.vue', import.meta.url),
			'utf8',
		)
		expect(page).toContain('<RecordHistoryView')
		const history = readFileSync(
			new URL('../../app/components/record/RecordHistoryView.vue', import.meta.url),
			'utf8',
		)
		expect(history).toContain('pages.records.tabs')
		expect(history).toContain('pages.records.sort')
		expect(history).toContain('pages.records.table')
		expect(history).toContain('pages.records.empty')
		expect(page).not.toContain('pages.myRecords.tabs')
		expect(page).not.toContain('pages.myRecords.sort')
		expect(page).not.toContain('pages.myRecords.table')
	})

	it('highlights viewer rows only on global record history', () => {
		const table = readFileSync(
			new URL('../../app/components/record/RecordHistoryTable.vue', import.meta.url),
			'utf8',
		)
		const row = readFileSync(
			new URL('../../app/components/common/DataTableRow.vue', import.meta.url),
			'utf8',
		)
		const globalPage = readFileSync(
			new URL('../../app/pages/records/index.vue', import.meta.url),
			'utf8',
		)
		const personalPage = readFileSync(
			new URL('../../app/pages/records/me.vue', import.meta.url),
			'utf8',
		)
		expect(table).toContain('viewerUserId === record.userId')
		expect(table).toContain(':highlighted="highlightedRecordIds?.has(record.id)"')
		expect(row).toContain("viewer ? 'bg-primary/10 text-highlighted' : 'bg-card/60'")
		expect(row).toContain("'record-history-highlight': highlighted")
		expect(globalPage).toContain(':viewer-user-id="session.user?.id"')
		expect(personalPage).not.toContain('viewer-user-id')
		expect(globalPage).not.toContain('@select')
		expect(personalPage).not.toContain('@select')
	})
})
