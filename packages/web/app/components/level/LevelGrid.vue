<template>
	<div
		class="grid gap-4"
		:class="
			containerResponsive
				? 'min-w-0 grid-cols-1 @min-[36rem]/playlist-results:grid-cols-2 @min-[54rem]/playlist-results:grid-cols-3 @min-[72rem]/playlist-results:grid-cols-4'
				: [
						'sm:grid-cols-2',
						{
							'lg:grid-cols-3 xl:grid-cols-4': columns === 4,
							'xl:grid-cols-3': columns === 3,
						},
					]
		"
	>
		<template v-if="pendingCount">
			<LevelCardSkeleton v-for="index in pendingCount" :key="index" />
		</template>
		<LevelCard
			v-else
			v-for="level in levels"
			:key="level.levelItemId ?? level.id"
			:level="level"
			:transition-scope="
				level.levelItemId == null
					? transitionScope
					: `${transitionScope}-${level.levelItemId}`
			"
		/>
	</div>
</template>

<script setup lang="ts">
import type { LevelSummary } from '~/types/app'

withDefaults(
	defineProps<{
		levels: LevelSummary[]
		transitionScope: string
		columns?: 2 | 3 | 4
		containerResponsive?: boolean
		pendingCount?: number
	}>(),
	{ columns: 3 },
)
</script>
