<script setup lang="ts">
import type { WorkshopSummary } from '~/types/app'

withDefaults(
	defineProps<{ workshops: WorkshopSummary[]; columns?: 1 | 3 | 4; pending?: boolean }>(),
	{ columns: 3 },
)
</script>

<template>
	<div
		class="grid grid-cols-1 gap-4"
		:class="{
			'sm:grid-cols-2': columns !== 1,
			'lg:grid-cols-3 xl:grid-cols-4': columns === 4,
			'xl:grid-cols-3': columns === 3,
		}"
	>
		<WorkshopCard v-for="index in pending ? 6 : 0" :key="`pending-${index}`" />
		<WorkshopCard
			v-for="workshop in workshops"
			:key="workshop.workshopId"
			:workshop="workshop"
		/>
	</div>
</template>
