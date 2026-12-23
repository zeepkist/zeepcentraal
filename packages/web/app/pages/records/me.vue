<template>
	<ShowcasePage>
		<PageHeader title-only :title="t('pages.myRecords.title')">
			<template #actions>
				<RecordLiveControls
					:status="data.liveStatus.value"
					:labels="liveStatusLabels"
					:sound-enabled="sounds.enabled.value"
					@update:sound-enabled="sounds.setEnabled"
				/>
			</template>
		</PageHeader>

		<RecordHistoryToolbar
			:view="view"
			:view-label="t('pages.records.tabs.label')"
			:view-options="tabOptions"
			:sort="sort"
			:sort-label="t('pages.records.sort.label')"
			:sort-options="sortOptions"
			sort-id="my-records-sort"
			@update:view="data.setView"
			@update:sort="data.setSort"
		/>

		<RecordSetupPrompt
			v-if="data.hasNoRecords.value"
			:title="t('pages.myRecords.setup.title')"
			:description="t('pages.myRecords.setup.description')"
			:action-label="t('pages.myRecords.setup.action')"
			href="/wiki/setup-modkist"
		/>

		<template v-else>
			<DataState
				:pending="
					data.countResult.fetching.value ||
					data.pagination.isInitialPending(
						data.result.fetching.value,
						data.rows.value.length,
					)
				"
				:error="data.countResult.error.value?.message || data.result.error.value?.message"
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
						transition-scope="records-me"
						:status-mode="view === 'world-records' ? 'none' : 'world-record-only'"
					/>
				</template>
			</DataState>
			<CursorPagination
				class="mt-4"
				:page="data.page.value"
				:can-go-previous="data.pagination.canGoPrevious(data.page.value)"
				:can-go-next="data.pagination.canGoNext(data.page.value)"
				:pending="data.result.fetching.value"
				v-bind="paginationLabels"
				@first="data.pagination.first()"
				@previous="data.pagination.previous(data.page.value)"
				@next="data.pagination.next(data.page.value)"
				@last="data.pagination.last()"
			/>
		</template>
	</ShowcasePage>
</template>

<script setup lang="ts">
import type { RecordHistoryView } from '~/utils/recordHistory'

const session = useSessionStore()
if (!session.user) {
	await navigateTo('/records', { replace: true })
}

const route = useRoute()
const { t } = useAppI18n()
const userId = computed(() => session.user?.id)
const view = computed(() => normalizeRecordHistoryView(route.query.view))
const sort = computed(() => normalizeRecordHistorySort(route.query.sort))
const data = useMyRecords(userId, view, sort)
const sounds = useRecordNotificationSounds({ batch: data.newRecordBatch })

useSeoMeta({
	title: () => t('pages.myRecords.seo.title'),
	description: () => t('pages.myRecords.seo.description'),
})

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
	status: t('common.worldRecord'),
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
const liveStatusLabels = computed(() => ({
	connecting: t('pages.records.live.connecting'),
	live: t('pages.records.live.active'),
	paused: t('pages.records.live.paused'),
	error: t('pages.records.live.error'),
	enableSound: t('pages.records.live.enableSound'),
	disableSound: t('pages.records.live.disableSound'),
	soundOn: t('pages.records.live.soundOn'),
	soundOff: t('pages.records.live.soundOff'),
	onlyMine: t('pages.records.live.onlyMine'),
}))
const paginationLabels = computed(() => ({
	label: t('common.pagination'),
	loadingLabel: t('common.loading'),
	firstLabel: t('common.first'),
	previousLabel: t('common.previous'),
	nextLabel: t('common.next'),
	lastLabel: t('common.last'),
}))

const { supporters } = useSupporterBadges()
if (import.meta.server && userId.value) await Promise.all([data.result, data.countResult])
</script>
