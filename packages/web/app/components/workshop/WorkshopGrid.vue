<script setup lang="ts">
import type { WorkshopSummary } from '~/types/app'

withDefaults(defineProps<{ workshops: WorkshopSummary[]; columns?: 1 | 3 | 4; pending?: boolean }>(), { columns: 3 })
</script>

<template>
	<div class="grid grid-cols-1 gap-4" :class="{ 'sm:grid-cols-2': columns !== 1, '3xl:grid-cols-4 2xl:grid-cols-3 xl:grid-cols-2': columns === 4, 'xl:grid-cols-3': columns === 3 }">
		<MediaListingCardSkeleton v-for="index in pending ? 6 : 0" :key="index" variant="workshop" />
		<WorkshopCard v-for="workshop in workshops" :key="workshop.workshopId" :workshop="workshop" />
	</div>
</template>
