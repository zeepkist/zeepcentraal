<template>
	<ExplorerLayout>
		<template #header>
			<PageHeader title-only :title="t('pages.levels.title')" />
		</template>
		<template #sidebar>
			<LevelFilterPanel :explorer="explorer" />
		</template>
		<div class="min-w-0 space-y-6">
			<DataState
				:pending="pagination.isInitialPending(result.fetching.value, levels.length)"
				:error="result.error.value?.message"
				:empty="levels.length === 0"
				:loading-label="t('common.loading')"
				:error-title="t('common.error')"
				:empty-title="t('common.empty')"
			>
				<template #pending><LevelGridSkeleton :columns="4" /></template>
				<LevelGrid :levels="levels" :columns="4" transition-scope="levels-explorer" />
			</DataState>
			<ExplorerPagination
				:page="page"
				:pagination="pagination"
				:pending="result.fetching.value"
			/>
		</div>
	</ExplorerLayout>
</template>

<script setup lang="ts">
usePageSeo('levels')
defineOgImage('LevelExplorer.takumi', { slug: 'levels' }, { cacheMaxAgeSeconds: 604_800 })
const { t } = useAppI18n()
const session = useSessionStore()
const viewerId = computed(() => session.user?.id)
const explorer = useLevels(viewerId)
const { levels, page, pagination, result } = explorer
</script>
