<script setup lang="ts">
defineProps<{ metrics: Array<{ label: string; value: string }> }>()
</script>

<template>
	<dl class="grid grid-cols-4 gap-2 text-sm">
		<div v-for="metric in metrics" :key="metric.label" class="min-w-0">
			<dt class="truncate text-xs text-muted-foreground" :title="metric.label">{{ metric.label }}</dt>
			<dd class="truncate font-semibold tabular-nums text-highlighted" :title="metric.value">{{ metric.value }}</dd>
		</div>
	</dl>
</template>
