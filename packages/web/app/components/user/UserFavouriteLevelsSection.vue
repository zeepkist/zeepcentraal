<script setup lang="ts">
import type { CursorPage, LevelSummary } from '~/types/app'

defineProps<{
	id: string
	title: string
	levels: LevelSummary[]
	pending: boolean
	paginationPending: boolean
	error?: string
	page: CursorPage
	pagination: ReturnType<typeof useCursorPagination>
	transitionScope: string
	labels: {
		loading: string
		error: string
		empty: string
	}
}>()
</script>

<template>
	<section :aria-labelledby="id">
		<SectionHeader :id="id" :title="title" />
		<DataState
			:pending="pending"
			:error="error"
			:empty="levels.length === 0"
			:loading-label="labels.loading"
			:error-title="labels.error"
			:empty-title="labels.empty"
		>
			<template #pending>
				<LevelGridSkeleton :columns="3" />
			</template>
			<LevelGrid :levels="levels" :transition-scope="transitionScope" :columns="3" />
		</DataState>
		<ExplorerPagination
			class="mt-4"
			:page="page"
			:pagination="pagination"
			:pending="paginationPending"
		/>
	</section>
</template>
