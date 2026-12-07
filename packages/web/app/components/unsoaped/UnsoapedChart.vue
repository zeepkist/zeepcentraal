<script setup lang="ts">
import { BarChart, DonutChart, FunnelChart, LineChart } from '#components'
import { MEDALS } from '~/utils/medals'
import { formatMetric } from './format'
import type { UnsoapedBlock } from './story-schema'

const props = defineProps<{ chart: Extract<UnsoapedBlock, { type: 'chart' }> }>()
const points = computed(() => props.chart.points)
const isLine = computed(() => props.chart.style === 'line')
const isDonut = computed(() => ['paints', 'wheels', 'ratings'].includes(props.chart.style))
const isFunnel = computed(() => props.chart.style === 'funnel')
const ratings = {
	'--': { icon: 'mood-angry-filled', label: 'Very negative', color: '#991a3a' },
	'-': { icon: 'mood-sad-filled', label: 'Negative', color: '#bd4b4e' },
	'0': { icon: 'mood-empty-filled', label: 'Neutral', color: '#8b5600' },
	'+': { icon: 'mood-smile-filled', label: 'Positive', color: '#377c30' },
	'++': { icon: 'mood-happy-filled', label: 'Very positive', color: '#005339' },
} as const
const isRating = computed(() => points.value.every(({ label }) => Boolean(rating(label))))
const chartTheme = {
	axis: { tickColor: 'var(--scene-fg)', labelColor: 'var(--scene-fg)', tickSize: '1rem', labelSize: '1.125rem', tickWeight: 600 },
	grid: { color: 'color-mix(in srgb,var(--scene-fg) 24%,transparent)' },
	legend: { color: 'var(--scene-fg)' },
	funnel: {
		valueWeight: 700,
		labelWeight: 700
	}
}
const palette = ['#55349d', '#166384', '#bc521a', '#b52d6a', '#47651a', '#92700e', '#614677', '#365863']
const paint: Record<string, string> = {
	Concrete: '#777d84', Grass: '#487d37', Asphalt: '#343941', Ice: '#357a9d',
	Orange: '#c95f17', Yellow: '#eec92b', Purple: '#7548a3', Other: '#536574',
}
const isRatingDonut = computed(() => props.chart.style === 'ratings')
const categories = computed(() =>
	Object.fromEntries(points.value.map((point, index) => [
		String(index),
		{
			name: rating(point.label)?.label ?? point.label,
			color: rating(point.label)?.color ?? paint[point.label] ?? palette[index % palette.length] ?? '#55349d',
		},
	])),
)
const series = computed(() => ({ value: { name: props.chart.title, color: 'var(--scene-fg)' } }))
const values = computed(() => points.value.map(({ value }) => value))
const cartesianAxes = computed(() => ({
	yDomain: [0, undefined] as [number, undefined],
	yFormatter: formatValue,
	xFormatter: formatAxis,
	xNumTicks: points.value.length,
	padding: { left: 36, right: 24, top: 12, bottom: 12 },
}))
function formatAxis(index: number) {
	const label = points.value[index]?.label ?? ''
	return label.length > 12 ? `${label.slice(0, 10).trimEnd()}…` : label
}
function tooltipTitle(point: { label: string }) {
	return rating(point.label)?.label ?? point.label
}
function rating(label: string) {
	return ratings[label as keyof typeof ratings]
}
function formatValue(value: number) {
	return formatMetric({ label: '', unit: props.chart.unit, value })
}
function medalAsset(label: string) {
	return MEDALS.find(({ key }) => key === label.toLowerCase())?.src
}
</script>

<template>
	<div class="data-chart" :class="{ 'distribution-chart': isDonut }">
		<div class="chart-viewport" :class="{ 'month-viewport': chart.style === 'months' }">
			<div class="chart-plot" :class="{ 'funnel-plot': isFunnel }">
				<ClientOnly>
					<DonutChart v-if="isDonut" :data="values" :theme="chartTheme" :categories="categories" :height="250" :duration="0" hide-legend />
					<FunnelChart v-else-if="isFunnel" :data="values" :theme="chartTheme" :categories="categories" :height="320" :duration="0" :value-formatter="formatValue" :show-percentage="false" :label-size="24" hide-legend variant="layered" last-shape-type="rectangle"/>
					<LineChart v-else-if="isLine" v-bind="cartesianAxes" :data="points" :theme="chartTheme" :categories="series" :y-axis="['value']" :tooltip-title-formatter="tooltipTitle" :height="250" :duration="0" hide-legend />
					<BarChart v-else v-bind="cartesianAxes" :data="points" :theme="chartTheme" :categories="series" :y-axis="['value']" :tooltip-title-formatter="tooltipTitle" :height="250" :duration="0" :hide-x-axis="isRating" hide-legend />
				</ClientOnly>
			</div>
		</div>
		<dl class="chart-legend" :class="{ 'ratings-legend': isRatingDonut }">
			<div v-for="(point, index) in points" :key="point.label" class="chart-stat">
				<dt>
					<img v-if="medalAsset(point.label)" :src="medalAsset(point.label)" width="30" height="30" alt="">
					<TablerIcon v-else-if="rating(point.label)" :name="rating(point.label)?.icon ?? 'mood-empty-filled'" :style="{ color: isRatingDonut ? rating(point.label)?.color : undefined }" class="size-7" aria-hidden="true" />
					<span v-else-if="isDonut" class="swatch" :style="{ backgroundColor: categories[String(index)]?.color }" aria-hidden="true" />
					<span :class="{ 'sr-only': rating(point.label) && !isRatingDonut }">{{ rating(point.label)?.label ?? point.label }}<template v-if="isFunnel && index < points.length - 1"> or better</template></span>
				</dt>
				<dd>{{ formatValue(point.value) }}</dd>
			</div>
		</dl>
	</div>
	<UnsoapedMetrics v-if="chart.metrics" :metrics="chart.metrics" />
	<section v-if="chart.ranking" class="chart-ranking">
		<h4>{{ chart.ranking.title }}</h4>
		<p v-if="chart.ranking.description">{{ chart.ranking.description }}</p>
		<UnsoapedRanking :rows="chart.ranking.rows" :label="chart.ranking.title" />
	</section>
</template>

<style scoped>
.data-chart { display: grid; gap: .85rem; }
.distribution-chart { grid-template-columns: minmax(0,1fr) minmax(0,1fr); align-items: center; }
.chart-plot {
	block-size: 250px;
	min-width: 0;
}
.funnel-plot { block-size: 320px; }
.chart-viewport { min-width: 0; }
.month-viewport { overflow-x: auto; }
.month-viewport .chart-plot { min-width: 38rem; }
.chart-legend { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,9rem),1fr)); gap: 0 1.2rem; }
.ratings-legend { grid-template-columns: minmax(0,1fr); }
.chart-ranking { margin-block-start: .75rem; }
.chart-ranking h4 { font-size: clamp(1.25rem, 3vw, 1.75rem); font-weight: 800; }
.chart-ranking p { margin-block-end: .6rem; }
.chart-stat { display: flex; justify-content: space-between; align-items: center; gap: .6rem; padding-block: .55rem; border-block-end: 1px solid color-mix(in srgb,currentColor 24%,transparent); }
.chart-stat dt { display: flex; align-items: center; gap: .35rem; font-size: .875rem; }
.chart-stat dd { font-weight: 800; font-variant-numeric: tabular-nums; }
.swatch { flex: 0 0 .65rem; height: .65rem; border-radius: 50%; }
@media (max-width: 46rem) {
	.distribution-chart { grid-template-columns: minmax(0,1fr); }
}
</style>
