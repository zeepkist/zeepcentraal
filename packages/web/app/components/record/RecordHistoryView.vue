<template>
	<RecordHistoryToolbar
		:view="view"
		:view-label="t('pages.records.tabs.label')"
		:view-options="tabOptions"
		:sort="sort"
		:sort-label="t('pages.records.sort.label')"
		:sort-options="sortOptions"
		:sort-id="sortId"
		@update:view="data.setView"
		@update:sort="data.setSort"
	/>

	<slot v-if="showSetup" name="setup" />
	<template v-else>
		<DataState
			:pending="
				countPending ||
				data.pagination.isInitialPending(data.result.fetching.value, data.rows.value.length)
			"
			:error="countError || data.result.error.value?.message"
			:empty="data.rows.value.length === 0"
			:loading-label="t('common.loading')"
			:error-title="t('common.error')"
			:empty-title="t('pages.records.empty')"
			render-pending
		>
			<template #default="{ pending }">
				<RecordHistoryTable
					:supporters="supporters"
					:records="data.rows.value"
					:pending-rows="pending ? 6 : undefined"
					compact
					rank-first
					:labels="tableLabels"
					:highlighted-record-ids="data.highlightedRecordIds.value"
					:live-update-label="t('pages.records.liveUpdate')"
					:viewer-user-id="viewerUserId"
					:transition-scope="transitionScope"
					:status-mode="statusMode"
					:show-player="showPlayer"
				/>
			</template>
		</DataState>
		<ExplorerPagination
			class="mt-4"
			:page="data.page.value"
			:pagination="data.pagination"
			:pending="data.result.fetching.value"
		/>
	</template>
</template>
<script setup lang="ts">
import type { RecordHistorySort, RecordHistoryView } from '~/utils/recordHistory'
const props = defineProps<{
	data: ReturnType<typeof useRecordHistory>
	view: RecordHistoryView
	sort: RecordHistorySort
	sortId: string
	transitionScope: string
	viewerUserId?: number
	showPlayer?: boolean
	statusMode: 'all' | 'none' | 'world-record-only'
	showSetup?: boolean
	countPending?: boolean
	countError?: string
}>()
const { t } = useAppI18n()
const { supporters } = useSupporterBadges()
const tabOptions = computed<Array<{ value: RecordHistoryView; label: string }>>(() => [
	{ value: 'recent' as const, label: t('pages.records.tabs.recent') },
	{
		value: 'personal-bests' as const,
		label: t('pages.records.tabs.personalBests'),
	},
	{
		value: 'world-records' as const,
		label: t('pages.records.tabs.worldRecords'),
	},
])
const sortOptions = computed(() => [
	{ value: 'latest' as const, label: t('pages.records.sort.latest') },
	{ value: 'valuable-levels' as const, label: t('pages.records.sort.valuableLevels') },
	{ value: 'valuable-pbs' as const, label: t('pages.records.sort.valuablePbs') },
])
const tableLabels = computed(() => ({
	level: t('common.level'),
	player: t('common.user'),
	unknownPlayer: t('common.unknownPlayer'),
	rank: t('common.rank'),
	time: t('common.time'),
	delta: t('common.delta'),
	status: props.showPlayer ? t('pages.records.table.status') : t('common.worldRecord'),
	personalBest: t('common.personalBest'),
	worldRecord: t('common.worldRecord'),
	levelPoints: t('common.levelPoints'),
	points: t('common.points'),
	pointsHelp: t('pages.records.table.pointsHelp'),
	rankedPoints: t('common.rankedPoints'),
	rankedPointsHelp: t('pages.records.table.rankedPointsHelp'),
	date: t('common.set'),
	notRanked: t('common.unavailable'),
	decayPercentage: t('pages.records.table.decayPercentage'),
	openRecord: t('pages.records.table.openRecord'),
}))
</script>
