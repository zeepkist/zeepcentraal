<template>
	<ShowcasePage>
		<PageHeader title-only :title="t('pages.records.title')">
			<template #actions>
				<div class="flex flex-wrap items-center justify-end gap-2">
					<RecordLiveControls
						:status="data.liveStatus.value"
						:sound-enabled="sounds.enabled.value"
						:show-only-mine="Boolean(session.user)"
						:only-mine="sounds.onlyMine.value"
						@update:sound-enabled="sounds.setEnabled"
						@update:only-mine="sounds.setOnlyMine"
					/>
					<UButton v-if="session.user" to="/records/me" color="primary" variant="soft">
						<TablerIcon name="user-circle" class="size-4" />
						{{ t('pages.records.myRecordsAction') }}
					</UButton>
				</div>
			</template>
		</PageHeader>

		<RecordHistoryView
			:data="data"
			:view="view"
			:sort="sort"
			sort-id="records-sort"
			transition-scope="records-index"
			status-mode="all"
			:viewer-user-id="session.user?.id"
			show-player
		/>
	</ShowcasePage>
</template>

<script setup lang="ts">
const session = useSessionStore()
const route = useRoute()
const { t } = useAppI18n()
const view = computed(() => normalizeRecordHistoryView(route.query.view))
const sort = computed(() => normalizeRecordHistorySort(route.query.sort))
const data = useRecordHistory({ view, sort, namespace: 'records' })
const viewerUserId = computed(() => session.user?.id)
const sounds = useRecordNotificationSounds({
	batch: data.newRecordBatch,
	viewerUserId,
	allowOnlyMine: true,
})

usePageSeo('records')
useRecordsOgImage()
useDiscordComponentEmbed(() => ({
	title: t('pages.records.seo.title'),
	rows: data.result.error.value
		? undefined
		: data.rows.value.slice(0, 3).map((row) => ({
				name: `${row.userName ?? row.userSteamId ?? 'Unknown player'} | ${row.levelName}`,
				url: `/record/${row.id}`,
				rank: row.levelPosition,
				value: formatTime(row.time, { clock: 'hours' }),
			})),
}))

if (import.meta.server) await data.result
</script>
