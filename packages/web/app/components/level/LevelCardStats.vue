<script setup lang="ts">
defineProps<{ metrics: Array<{ label: string; value: string }>; pending?: boolean }>()
</script>

<template>
	<dl class="grid grid-cols-4 gap-2 text-sm">
		<template v-if="pending">
			<div v-for="index in 4" :key="index" class="min-w-0">
				<USkeleton class="my-0.5 h-3 w-10 max-w-full" />
				<USkeleton class="my-0.5 h-4 w-8 max-w-full" />
			</div>
		</template>
		<div v-else v-for="metric in metrics" :key="metric.label" class="min-w-0">
			<dt class="truncate text-xs text-muted-foreground" :title="metric.label">{{ metric.label }}</dt>
			<dd class="truncate font-semibold tabular-nums text-highlighted" :title="metric.value">{{ metric.value }}</dd>
		</div>
	</dl>
</template>
