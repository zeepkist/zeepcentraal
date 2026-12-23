<template>
	<section :aria-labelledby="id">
		<SectionHeader :id="id" :title="title">
			<UButton
				:to="actionTo"
				color="neutral"
				variant="soft"
				trailing-icon="i-tabler-arrow-right"
			>
				{{ actionLabel }}
			</UButton>
		</SectionHeader>
		<DataState
			:pending="pending"
			:error="error"
			:empty="levels.length === 0"
			:loading-label="labels.loading"
			:error-title="labels.error"
			:empty-title="labels.empty"
		>
			<template #pending>
				<LevelGridSkeleton :columns="columns" />
			</template>
			<LevelGrid :levels="levels" :columns="columns" :transition-scope="transitionScope" />
		</DataState>
	</section>
</template>

<script setup lang="ts">
import type { LevelSummary } from '~/types/app'

withDefaults(
	defineProps<{
		id: string
		title: string
		actionLabel: string
		actionTo: string
		transitionScope: string
		levels: LevelSummary[]
		pending: boolean
		error?: string
		labels: {
			loading: string
			error: string
			empty: string
		}
		columns?: 2 | 3 | 4
	}>(),
	{ columns: 3 },
)
</script>
