<script setup lang="ts">
import { MEDALS } from '~/utils/medals'
import { formatMetric } from './format'
import type { UnsoapedMetric } from './story-schema'

defineProps<{ metrics: UnsoapedMetric[]; medals?: boolean }>()

function medalImage(label: string) {
	return MEDALS.find(({ key }) => label.toLowerCase() === `${key} medals`)?.src
}
</script>

<template>
	<dl class="metric-grid" :class="{ 'medal-totals': medals }">
		<div v-for="metric in metrics" :key="metric.label">
			<dt>{{ metric.label }}</dt>
			<dd>
				<img v-if="medals && medalImage(metric.label)" :src="medalImage(metric.label)" width="72" height="72" alt="" class="medal-image">
				<NuxtLink v-if="'to' in metric && metric.to" :to="metric.to" :class="{ 'level-link': 'image' in metric && metric.image }">
					<img v-if="'image' in metric && metric.image" :src="metric.image" width="320" height="180" loading="lazy" alt="" class="level-thumbnail">
					{{ formatMetric(metric) }}
				</NuxtLink>
				<span v-else>{{ formatMetric(metric) }}</span>
			</dd>
		</div>
	</dl>
</template>

<style scoped>
.metric-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 8rem), 1fr)); gap: .75rem 1rem; }
.metric-grid > div { display: flex; flex-direction: column-reverse; gap: .18rem; align-self: start; }
.metric-grid dt { font-size: .9rem; line-height: 1.25; font-weight: 650; }
.metric-grid dd { font-size: clamp(1.2rem, 3.5vw, 2.55rem); line-height: 1.03; font-weight: 900; letter-spacing: 0; overflow-wrap: anywhere; }
a { text-decoration: underline; text-decoration-thickness: .06em; text-underline-offset: .12em; }
.level-link { display: grid; gap: .4rem; }
.level-thumbnail { width: min(100%, 17rem); aspect-ratio: 16 / 9; object-fit: cover; }
.medal-totals { grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr)); gap: 1.5rem; }
.medal-totals dd { display: flex; align-items: center; gap: .6rem; font-size: clamp(1.8rem, 4vw, 3.5rem); }
.medal-image { width: clamp(3rem, 5vw, 4.5rem); height: auto; flex: none; }
.featured-block .metric-grid dd { font-size: clamp(1.8rem, 5.4vw, 4rem); }
</style>
