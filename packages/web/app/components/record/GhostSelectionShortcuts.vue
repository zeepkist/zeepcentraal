<script setup lang="ts">
import type { GhostRecordSource } from '~/types/ghost'
defineProps<{
	worldRecord?: GhostRecordSource | null
	viewerPersonalBest?: GhostRecordSource | null
	worldRecordLabel: string
	personalBestLabel: string
	locked?: boolean
	selectedIds?: ReadonlySet<number>
}>()
defineEmits<{ select: [source: GhostRecordSource] }>()
</script>
<template>
	<div class="flex flex-wrap gap-2">
		<UButton
			v-if="worldRecord?.ghostUrl"
			color="primary"
			variant="soft"
			icon="i-tabler-trophy"
			:disabled="locked || selectedIds?.has(worldRecord.recordId)"
			@click="$emit('select', worldRecord)"
		>
			{{ worldRecordLabel }}
		</UButton>
		<UButton
			v-if="viewerPersonalBest?.ghostUrl"
			color="neutral"
			variant="soft"
			icon="i-tabler-user-star"
			:disabled="locked || selectedIds?.has(viewerPersonalBest.recordId)"
			@click="$emit('select', viewerPersonalBest)"
		>
			{{ personalBestLabel }}
		</UButton>
	</div>
</template>
