<script setup lang="ts">
import { formatMetric } from '#shared/unsoaped/format'
import type { UnsoapedMetric } from '#shared/unsoaped/schema'

defineProps<{ metrics: UnsoapedMetric[] }>()
</script>

<template>
	<dl class="metric-grid">
		<div v-for="metric in metrics" :key="metric.label">
			<dt>{{ metric.label }}</dt>
			<dd>{{ formatMetric(metric) }}</dd>
		</div>
	</dl>
</template>

<style scoped>
.metric-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 8rem), 1fr)); gap: .75rem 1rem; }
.metric-grid > div { display: flex; flex-direction: column-reverse; gap: .18rem; align-self: start; }
.metric-grid dt { font-size: .79rem; line-height: 1.25; font-weight: 650; }
.metric-grid dd { font-size: clamp(1.05rem, 3vw, 2rem); line-height: 1.03; font-weight: 900; letter-spacing: -.038em; overflow-wrap: anywhere; }
</style>
