<script setup lang="ts">
import { MEDALS } from '~/utils/medals'
import { formatMetric } from './format'
import type { UnsoapedMetric } from './story-schema'

defineProps<{ metrics: UnsoapedMetric[]; medals?: boolean; featured?: boolean; grouped?: boolean }>()

function medalImage(label: string) {
	return MEDALS.find(({ key }) => label.toLowerCase() === `${key} medals`)?.src
}
</script>

<template>
	<dl class="metric-grid" :style="{ '--other-metrics': Math.max(1, metrics.length - 1) }" :class="{ 'medal-totals': medals }">
		<div v-for="(metric, index) in metrics" :data-enter="grouped ? undefined : 'stat'" :data-delay="index % 4 * 60" :style="{ '--delay': index % 4 * 60 + 'ms' }" :key="metric.label">
			<dt :class="{ 'sr-only': metric.label === 'Track' && 'image' in metric && metric.image }">{{ metric.label }}</dt>
			<dd>
				<img v-if="medals && medalImage(metric.label)" :src="medalImage(metric.label)" width="72" height="72" alt="" class="medal-image">
				<UnsoapedLevelCard v-if="'image' in metric && metric.image && metric.to" :name="formatMetric(metric)" :to="metric.to" :image="metric.image" />
				<NuxtLink v-else-if="'to' in metric && metric.to" :to="metric.to">{{ formatMetric(metric) }}</NuxtLink>
				<template v-else-if="featured && metric.unit === 'count' && Number.isSafeInteger(metric.value)">
					<span :class="{ 'lead-value': index === 0 }" class="count-final">{{ formatMetric(metric) }}</span>
					<span class="lead-counter" aria-hidden="true" :data-value="metric.value" />
				</template>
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
.medal-totals { grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr)); gap: 1.5rem; }
.medal-totals dd { display: flex; align-items: center; gap: .6rem; font-size: clamp(1.8rem, 4vw, 3.5rem); }
.medal-image { width: clamp(3rem, 5vw, 4.5rem); height: auto; flex: none; }
.featured-block .metric-grid dd { font-size: clamp(1.8rem, 5.4vw, 4rem); }
.lead-counter { display: none; }
.featured-block .metric-grid { grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr)); gap: 2rem; }
.featured-block .metric-grid:not(:has(.level-card)) > div:first-child { grid-column: 1 / -1; }
.featured-block .metric-grid:not(:has(.level-card)) > div:first-child dd { font-size: clamp(2.5rem, 12vw, 12rem); letter-spacing: normal; }
.featured-block dt { font-size: clamp(1rem, 2vw, 1.5rem); }
.metric-grid:has(.level-card) {
	grid-template-columns: repeat(min(2, var(--other-metrics)), minmax(0,1fr));
	gap: 1.25rem;
}
.metric-grid > div:has(.level-card) { grid-column: 1 / -1; order: -1; gap: .6rem; }
.metric-grid > div:has(.level-card) dt { padding-inline: .5rem; }
@container level-stats (min-width: 40rem) {
	.metric-grid:has(.level-card) {
		grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
		column-gap: clamp(1.5rem, 5vw, 5rem);
		align-content: center;
	}
	.metric-grid > div:has(.level-card) { grid-column: 1; grid-row: 1 / span var(--other-metrics); }
	.metric-grid > div { align-self: center; }
}
</style>
