<script setup lang="ts">
const { t } = useAppI18n()
const session = useSessionStore()

usePageSeo('workshop')
const {
	search,
	author,
	sort,
	result,
	workshops,
	page,
	pagination,
	authorSuggestions,
	applyFilters,
} = useWorkshops()
if (import.meta.server) await result
</script>

<template>
	<ExplorerLayout>
		<template #header>
			<PageHeader title-only :title="t('pages.workshop.title')" />
		</template>
		<template #sidebar>
			<div class="space-y-4">
				<WorkshopFilterPanel
					v-model:search="search"
					v-model:author="author"
					v-model:sort="sort"
					:result-count="result.data.value?.workshopItems?.totalCount ?? 0"
					:author-suggestions="authorSuggestions.suggestions.value"
					:author-suggestions-pending="authorSuggestions.pending.value"
					@apply="applyFilters"
				/>
				<WorkshopScanRequest v-if="session.user" />
			</div>
		</template>
		<div class="min-w-0 space-y-6">
			<DataState
				v-slot="{ pending }"
				render-pending
				:pending="pagination.isInitialPending(result.fetching.value, workshops.length)"
				:error="result.error.value?.message"
				:empty="workshops.length === 0"
				:loading-label="t('common.loading')"
				:error-title="t('common.error')"
				:empty-title="t('common.empty')"
			>
				<WorkshopGrid :pending="pending" :workshops="workshops" :columns="4" />
			</DataState>
			<WorkshopPagination
				:page="page"
				:pagination="pagination"
				:pending="result.fetching.value"
			/>
		</div>
	</ExplorerLayout>
</template>
