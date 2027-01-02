<template>
	<ShowcasePage>
		<PageHeader title-only :title="t('pages.myRecords.title')">
			<template #actions>
				<RecordLiveControls
					:status="data.liveStatus.value"
					:sound-enabled="sounds.enabled.value"
					@update:sound-enabled="sounds.setEnabled"
				/>
			</template>
		</PageHeader>

		<RecordHistoryView
			:data="data"
			:view="view"
			:sort="sort"
			sort-id="my-records-sort"
			transition-scope="records-me"
			:status-mode="view === 'world-records' ? 'none' : 'world-record-only'"
			:show-setup="data.hasNoRecords.value"
			:count-pending="data.countResult.fetching.value"
			:count-error="data.countResult.error.value?.message"
			><template #setup
				><RecordSetupPrompt
					:title="t('pages.myRecords.setup.title')"
					:description="t('pages.myRecords.setup.description')"
					:action-label="t('pages.myRecords.setup.action')"
					href="/wiki/setup-modkist" /></template
		></RecordHistoryView>
	</ShowcasePage>
</template>

<script setup lang="ts">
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

if (import.meta.server && userId.value) await Promise.all([data.result, data.countResult])
</script>
