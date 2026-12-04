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
	canGoPrevious: boolean
	canGoNext: boolean
	transitionScope: string
	labels: {
		loading: string
		error: string
		empty: string
		pagination: string
		first: string
		previous: string
		next: string
		last: string
	}
}>()

defineEmits<{ first: []; previous: []; next: []; last: [] }>()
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
			<LevelGrid
				:levels="levels"
				:transition-scope="transitionScope"
				:columns="3"
			/>
		</DataState>
		<CursorPagination
			class="mt-4"
			:page="page"
			:can-go-previous="canGoPrevious"
			:can-go-next="canGoNext"
			:pending="paginationPending"
			:label="labels.pagination"
			:loading-label="labels.loading"
			:first-label="labels.first"
			:previous-label="labels.previous"
			:next-label="labels.next"
			:last-label="labels.last"
			@first="$emit('first')"
			@previous="$emit('previous')"
			@next="$emit('next')"
			@last="$emit('last')"
		/>
	</section>
</template>
