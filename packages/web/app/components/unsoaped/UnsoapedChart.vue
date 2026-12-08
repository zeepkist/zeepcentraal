<script setup lang="ts">
import { BarChart, DonutChart, FunnelChart, LineChart } from '#components'
import { MEDALS } from '~/utils/medals'
import { formatMetric } from './format'
import type { UnsoapedBlock } from './story-schema'

const props = defineProps<{ chart: Extract<UnsoapedBlock, { type: 'chart' }> }>()
const points = computed(() => {
	const ordered = props.chart.style === 'ratings' ? [...props.chart.points].reverse() : props.chart.points
	return ordered.map((point) => ({ ...point, rating: rating(point.label) }))
})
const isLine = computed(() => props.chart.style === 'line')
const isDonut = computed(() => ['paints', 'wheels', 'ratings'].includes(props.chart.style))
const isFunnel = computed(() => props.chart.style === 'funnel')
const ratings = {
	'--': { icon: 'mood-angry-filled', label: 'Very negative', fill: '#db91ad', ink: '#713149' },
	'-': { icon: 'mood-sad-filled', label: 'Negative', fill: '#f3ad98', ink: '#853d30' },
	'0': { icon: 'mood-empty-filled', label: 'Neutral', fill: '#f9da8f', ink: '#76500c' },
	'+': { icon: 'mood-smile-filled', label: 'Positive', fill: '#b9d996', ink: '#3e5f25' },
	'++': { icon: 'mood-happy-filled', label: 'Very positive', fill: '#8ec5ae', ink: '#16584b' },
} as const
const playerRatingColors: Record<string, { fill: string; ink: string }> = {
	'--': { fill: '#a94e78', ink: '#713149' },
	'-': { fill: '#dc7755', ink: '#321a1b' },
	'0': { fill: '#d4a83b', ink: '#342700' },
	'+': { fill: '#539a72', ink: '#102d20' },
	'++': { fill: '#16705f', ink: '#16584b' },
}
const isRating = computed(() => points.value.every((point) => point.rating))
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
			name: point.rating?.label ?? point.label,
			color: point.rating?.fill ?? paint[point.label] ?? palette[index % palette.length] ?? '#55349d',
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
	const base = ratings[label as keyof typeof ratings]
	if (!base || props.chart.id !== 'your-voting-fingerprint') return base
	return { ...base, ...playerRatingColors[label] }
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
					<DonutChart v-if="isDonut" :data="values" :theme="chartTheme" :categories="categories" :height="250" :duration="0" :pad-angle="3" :corner-radius="5" hide-legend :start-angle="450" :end-angle="90" />
					<FunnelChart v-else-if="isFunnel" :data="values" :theme="chartTheme" :categories="categories" :height="320" :duration="0" :value-formatter="formatValue" :show-percentage="false" :label-size="24" hide-legend variant="layered" last-shape-type="rectangle"/>
					<LineChart v-else-if="isLine" v-bind="cartesianAxes" :data="points" :theme="chartTheme" :categories="series" :y-axis="['value']" :tooltip-title-formatter="tooltipTitle" :height="250" :duration="0" hide-legend />
					<BarChart v-else v-bind="cartesianAxes" :data="points" :theme="chartTheme" :categories="series" :y-axis="['value']" :tooltip-title-formatter="tooltipTitle" :height="250" :duration="0" :hide-x-axis="isRating" hide-legend />
				</ClientOnly>
			</div>
		</div>
		<dl class="chart-legend" :class="{ 'ratings-legend': isRatingDonut, 'player-ratings': chart.id === 'your-voting-fingerprint' }">
			<div v-for="(point, index) in points" :key="point.label" class="chart-stat">
				<dt>
					<img v-if="medalAsset(point.label)" :src="medalAsset(point.label)" width="30" height="30" alt="">
					<span v-else-if="point.rating" class="rating-icon" :style="{ '--rating-fill': point.rating.fill, color: point.rating.ink }" aria-hidden="true">
						<TablerIcon :name="point.rating.icon" />
					</span>
					<span v-else-if="isDonut" class="swatch" :style="{ backgroundColor: categories[String(index)]?.color }" aria-hidden="true" />
					<span :class="{ 'sr-only': point.rating && !isRatingDonut }">{{ point.rating?.label ?? point.label }}<template v-if="isFunnel && index < points.length - 1"> or better</template></span>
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
.rating-icon {
	display: inline-grid;
	flex: none;
	place-items: center;
	inline-size: 2rem;
	block-size: 2rem;
	border-radius: 50%;
	background: color-mix(in srgb, var(--rating-fill) 75%, var(--scene-bg));
}
.ratings-legend .rating-icon { background: var(--rating-fill); }
.player-ratings .rating-icon { background: color-mix(in srgb, var(--rating-fill) 65%, white); }
.swatch { flex: 0 0 .65rem; height: .65rem; border-radius: 50%; }
@media (max-width: 46rem) {
	.distribution-chart { grid-template-columns: minmax(0,1fr); }
}

@supports (animation-timeline: view()) {
	@media (prefers-reduced-motion: no-preference) {
		.chart-viewport { view-timeline: --chart-reveal block; }
		.chart-plot :deep(.v-charts-bar-rectangle) {
			transform-box: fill-box;
			transform-origin: center bottom;
			animation: bars-rise linear both;
			animation-timeline: --chart-reveal;
			animation-range: cover 18% cover 58%;
		}
		.chart-plot :deep(.v-charts-pie),
		.chart-plot :deep(.vc-funnel-layered-shape),
		.chart-plot :deep(.vc-funnel-classic-shape) {
			transform-box: fill-box;
			transform-origin: center;
			animation: chart-settle linear both;
			animation-timeline: --chart-reveal;
			animation-range: cover 18% cover 58%;
		}
		.chart-plot:focus-within :deep(.v-charts-bar-rectangle),
		.chart-plot:focus-within :deep(.v-charts-pie),
		.chart-plot:focus-within :deep(.vc-funnel-layered-shape),
		.chart-plot:focus-within :deep(.vc-funnel-classic-shape) { animation: none; }
	}
}
@keyframes bars-rise {
	from { transform: scaleY(.3); opacity: .7; }
	to { transform: scaleY(1); opacity: 1; }
}
@keyframes chart-settle {
	from { transform: scale(.94); opacity: .7; }
	to { transform: scale(1); opacity: 1; }
}
</style>
