<script setup lang="ts">
import { MEDALS } from '~/utils/medals'

import { formatAwardMetric, formatMetric } from './format'
import { splitGameName } from './game-names'
import type { UnsoapedMetric } from './story-schema'

const props = defineProps<{
	standing?: boolean
	progress?: boolean
	metrics: UnsoapedMetric[]
	medals?: boolean
	featured?: boolean
	grouped?: boolean
}>()

const signed = new Intl.NumberFormat('en-GB', { signDisplay: 'exceptZero' })
const progressPairs = [
	['Starting rank', 'Global rank'],
	['Starting ranked points', 'Ranked points'],
	['Starting total points', 'Total points'],
] as const
const changes = computed(() => {
	const metrics = new Map(props.metrics.map((metric) => [metric.label, metric]))
	return progressPairs.flatMap<{
		metric: UnsoapedMetric
		start?: UnsoapedMetric
		change?: string
	}>(([from, to]) => {
		const start = metrics.get(from)
		const end = metrics.get(to)
		if (!start || !end) {
			const metric = start ?? end
			return metric ? [{ metric }] : []
		}
		if (typeof start.value !== 'number' || typeof end.value !== 'number') return []
		const delta = end.value - start.value
		return [
			{
				metric: end,
				start,
				change:
					end.unit === 'rank' ? `${signed.format(-delta)} places` : signed.format(delta),
			},
		]
	})
})

function medalImage(label: string) {
	return MEDALS.find(({ key }) => label.toLowerCase() === `${key} medals`)?.src
}
</script>

<template>
	<dl v-if="progress" class="progress-grid">
		<div
			v-for="({ start, metric: end, change }, index) in changes"
			:key="end.label"
			data-enter="stat"
			:style="{ '--delay': `${index * 60}ms` }"
		>
			<dt>{{ end.label }}</dt>
			<dd v-if="start">
				<strong>{{
					end.unit === 'rank' || start.value === end.value ? formatMetric(end) : change
				}}</strong>
				<span v-if="start.value === end.value">Unchanged</span>
				<span v-else-if="end.unit === 'rank'"
					>From {{ formatMetric(start) }} ({{ change }})</span
				>
				<span v-else>{{ formatMetric(start) }} to {{ formatMetric(end) }}</span>
			</dd>
			<dd v-else>
				<strong>{{ formatMetric(end) }}</strong>
			</dd>
		</div>
	</dl>
	<dl
		v-else
		class="metric-grid"
		:style="{
			'--medal-count': medals ? metrics.length : undefined,
			'--other-metrics': Math.max(1, metrics.length - 1),
		}"
		:class="{ 'medal-totals': medals }"
	>
		<div
			v-for="(metric, index) in metrics"
			:data-enter="grouped ? undefined : 'stat'"
			:data-delay="(index % 4) * 60"
			:style="{ '--delay': `${(index % 4) * 60}ms` }"
			:key="`${index}-${metric.label}`"
		>
			<dt
				:class="{
					'sr-only': metric.label === 'Level' && 'image' in metric && metric.image,
				}"
			>
				{{ standing && index === 1 ? 'of players' : splitGameName(metric.label).name
				}}<small v-if="splitGameName(metric.label).ids" class="game-id">{{
					splitGameName(metric.label).ids
				}}</small>
			</dt>
			<dd>
				<img
					v-if="medals && medalImage(metric.label)"
					:src="medalImage(metric.label)"
					width="72"
					height="72"
					alt=""
					class="medal-image"
				/>
				<RecordTime
					v-if="metric.unit === 'record-time'"
					:time="metric.value"
					:delta-from="metric.deltaFrom"
					delta-label="Gap to first"
				/>
				<UnsoapedLevelCard
					v-else-if="'image' in metric && metric.image && metric.to"
					:name="formatMetric(metric)"
					:to="metric.to"
					:image="metric.image"
				/>
				<UnsoapedPlayerName
					v-else-if="'to' in metric && metric.to?.startsWith('/user/')"
					:name="formatMetric(metric)"
					:to="metric.to"
				/>
				<NuxtLink v-else-if="'to' in metric && metric.to" :to="metric.to">{{
					formatMetric(metric)
				}}</NuxtLink>
				<template
					v-else-if="
						(featured || standing) &&
						metric.unit === 'count' &&
						Number.isSafeInteger(metric.value)
					"
				>
					<span :class="{ 'lead-value': index === 0 }" class="count-final">{{
						formatMetric(metric)
					}}</span>
					<span class="lead-counter" aria-hidden="true" :data-value="metric.value" />
				</template>
				<span v-else>{{
					standing ? formatAwardMetric(metric, index === 1) : formatMetric(metric)
				}}</span>
			</dd>
		</div>
	</dl>
</template>

<style scoped>
.game-id {
	display: block;
	font-size: 0.8em;
}
.progress-grid {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
	gap: 1rem;
}
.progress-grid div {
	background: color-mix(in srgb, currentColor 8%, transparent);
	padding: 1.25rem;
	border-radius: 1rem;
}
.progress-grid dt {
	font-weight: 750;
}
.progress-grid strong {
	display: block;
	font-size: clamp(1.75rem, 3.7vw, 4rem);
	font-weight: 900;
	line-height: 1.25;
	font-variant-numeric: tabular-nums;
}
.metric-grid {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(100%, 8rem), 1fr));
	gap: 0.75rem 1rem;
}
.metric-grid > div {
	display: flex;
	flex-direction: column-reverse;
	gap: 0.18rem;
	align-self: start;
}
.metric-grid dt {
	font-size: 0.9rem;
	line-height: 1.25;
	font-weight: 650;
}
.metric-grid dd {
	font-size: clamp(1.2rem, 3.5vw, 2.55rem);
	line-height: 1.03;
	font-weight: 900;
	letter-spacing: 0;
	overflow-wrap: anywhere;
}
a {
	text-decoration: underline;
	text-decoration-thickness: 0.06em;
	text-underline-offset: 0.12em;
}
.medal-totals {
	grid-template-columns: repeat(var(--medal-count), minmax(0, 1fr));
	gap: 1%;
	text-align: center;
}
.medal-totals > div {
	container-type: inline-size;
}
.medal-totals dd {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 0.5rem;
	font-size: min(23cqi, 3.5rem);
	white-space: nowrap;
}
.medal-totals dt {
	font-size: min(22cqi, 1rem);
	text-wrap: balance;
}
.medal-image {
	width: min(55cqi, 4.5rem);
	height: auto;
}
@media (max-width: 36rem) {
	.medal-totals {
		margin-inline: calc(0.5rem - var(--rail));
	}
}
.featured-block .metric-grid dd {
	font-size: clamp(1.8rem, 5.4vw, 4rem);
}
.lead-counter {
	display: none;
}
.featured-block .metric-grid:not(:has(.level-card)) {
	display: flex;
	flex-wrap: wrap;
	justify-content: center;
	gap: 2rem;
	text-align: center;
}
.featured-block .metric-grid:not(:has(.level-card)) > div {
	flex: 0 1 18rem;
	min-width: 0;
}
.featured-block .metric-grid:not(:has(.level-card)) > div:first-child {
	flex-basis: 100%;
}
.featured-block .metric-grid:not(:has(.level-card)) > div:first-child dd {
	font-size: clamp(2.5rem, 12vw, 12rem);
	letter-spacing: normal;
}
.award-standing .metric-grid {
	grid-template-columns: minmax(0, 1fr);
	gap: 0.85rem;
}
.award-standing .metric-grid > div:first-child dd {
	font-size: clamp(2.25rem, 5vw, 5rem);
}
.award-standing .metric-grid > div:last-child dd {
	font-size: clamp(1.4rem, 2.4vw, 2.4rem);
}
.featured-block dt {
	font-size: clamp(1rem, 2vw, 1.5rem);
}
.metric-grid:has(.level-card) {
	grid-template-columns: repeat(min(2, var(--other-metrics)), minmax(0, 1fr));
	gap: 1.25rem;
}
.metric-grid > div:has(.level-card) {
	grid-column: 1 / -1;
	order: -1;
	gap: 0.6rem;
}
.metric-grid > div:has(.level-card) dt {
	padding-inline: 0.5rem;
}
@container level-stats (min-width: 40rem) {
	.metric-grid:has(.level-card) {
		grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
		column-gap: clamp(1.5rem, 5vw, 5rem);
		align-content: center;
	}
	.metric-grid > div:has(.level-card) {
		grid-column: 1;
		grid-row: 1 / span var(--other-metrics);
	}
	.metric-grid > div {
		align-self: center;
	}
}
</style>
