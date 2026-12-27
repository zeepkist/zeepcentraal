<script setup lang="ts">
import { BarChart, DonutChart, FunnelChart, LineChart } from '#components'
import { MEDALS } from '~/utils/medals'

import { formatMetric } from './format'
import { splitGameName } from './game-names'
import { rankAxis } from './rank-axis'
import type { UnsoapedBlock } from './story-schema'

const props = defineProps<{ chart: Extract<UnsoapedBlock, { type: 'chart' }> }>()
const player = inject('unsoapedPlayer', false)
const points = computed(() => {
	const ordered =
		props.chart.style === 'ratings' ? [...props.chart.points].reverse() : props.chart.points
	return ordered.map((point) => ({ ...point, rating: rating(point.label) }))
})
const activityCard = computed(() =>
	['your-busiest-month', 'your-busiest-day'].includes(props.chart.id),
)
const surfaces = computed(() => props.chart.style === 'bars' && props.chart.unit === 'km')
const maxDistance = computed(() => Math.max(1, ...values.value))
const plot = useTemplateRef<HTMLElement>('plot')
const height = shallowRef(250)
const compact = shallowRef(false)
let resize: ResizeObserver | undefined
onMounted(() => {
	if (!plot.value) return
	resize = new ResizeObserver(([entry]) => {
		if (!entry) return
		height.value = Math.round(entry.contentRect.height)
		compact.value = entry.contentRect.width < 600
	})
	resize.observe(plot.value)
})
onBeforeUnmount(() => resize?.disconnect())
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
	axis: {
		tickColor: 'var(--scene-fg)',
		labelColor: 'var(--scene-fg)',
		tickSize: '1rem',
		labelSize: '1.125rem',
		tickWeight: 600,
	},
	grid: { color: 'color-mix(in srgb,var(--scene-fg) 24%,transparent)' },
	legend: { color: 'var(--scene-fg)' },
	funnel: {
		valueWeight: 700,
		labelWeight: 700,
	},
}
const palette = [
	'#55349d',
	'#166384',
	'#bc521a',
	'#b52d6a',
	'#47651a',
	'#92700e',
	'#614677',
	'#365863',
]
const paint: Record<string, string> = {
	Concrete: '#777d84',
	Grass: '#487d37',
	Asphalt: '#343941',
	Ice: '#357a9d',
	Orange: '#c95f17',
	Yellow: '#eec92b',
	Purple: '#7548a3',
	Other: '#536574',
}
const isRatingDonut = computed(() => props.chart.style === 'ratings')
const categories = computed(() =>
	Object.fromEntries(
		points.value.map((point, index) => [
			String(index),
			{
				name: point.rating?.label ?? point.label,
				color:
					point.rating?.fill ??
					paint[point.label] ??
					palette[index % palette.length] ??
					'#55349d',
			},
		]),
	),
)
const series = computed(() => ({ value: { name: props.chart.title, color: 'var(--scene-fg)' } }))
const values = computed(() => points.value.map(({ value }) => value))
const ranks = computed(() =>
	props.chart.id === 'climbing-the-ranks' ? rankAxis(values.value) : undefined,
)
const linePoints = computed(() =>
	ranks.value ? points.value.map((point) => ({ ...point, value: -point.value })) : points.value,
)
const cartesianAxes = computed(() => ({
	yDomain: ranks.value?.domain ?? ([0, undefined] as [number, undefined]),
	yExplicitTicks: ranks.value?.ticks,
	yFormatter: formatValue,
	xFormatter: formatAxis,
	xNumTicks: points.value.length,
	padding: { left: compact.value ? 6 : 36, right: compact.value ? 10 : 24, top: 12, bottom: 12 },
}))
function formatAxis(index: number) {
	const label = points.value[index]?.label ?? ''
	if (compact.value && points.value.length > 6) {
		if (props.chart.style === 'months') return label.slice(0, 1)
		if (isLine.value && index % Math.ceil(points.value.length / 4)) return ''
		if (props.chart.style === 'bars') return label.slice(0, 2)
	}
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
	if (ranks.value) return formatMetric({ label: '', unit: 'rank', value: Math.abs(value) })
	if (player && !value) return ''
	return formatMetric({ label: '', unit: props.chart.unit, value })
}
function medalAsset(label: string) {
	return MEDALS.find(({ key }) => key === label.toLowerCase())?.src
}
</script>

<template>
	<UnsoapedLobbyActivity v-if="chart.style === 'calendar'" :chart="chart" />
	<UnsoapedVersions v-else-if="chart.style === 'versions'" :points="chart.points" />
	<div v-else class="data-chart" :class="{ 'distribution-chart': isDonut }">
		<div
			v-if="!surfaces"
			class="chart-viewport"
			data-enter="plot"
			:class="{ 'month-viewport': chart.style === 'months' }"
		>
			<div
				ref="plot"
				class="chart-plot"
				:class="{ 'funnel-plot': isFunnel, 'race-plot': !isDonut && !isFunnel }"
			>
				<ClientOnly>
					<DonutChart
						v-if="isDonut"
						:data="values"
						:theme="chartTheme"
						:categories="categories"
						:height="height"
						:duration="0"
						:pad-angle="3"
						:corner-radius="5"
						hide-legend
						:start-angle="450"
						:end-angle="90"
					/>
					<FunnelChart
						v-else-if="isFunnel"
						:data="values"
						:theme="chartTheme"
						:categories="categories"
						:height="320"
						:duration="0"
						:value-formatter="formatValue"
						:show-percentage="false"
						:label-size="24"
						hide-legend
						variant="layered"
						last-shape-type="rectangle"
					/>
					<LineChart
						v-else-if="isLine"
						v-bind="cartesianAxes"
						:data="linePoints"
						:line-width="ranks ? 6 : 2"
						:theme="chartTheme"
						:categories="series"
						:tooltip-title-formatter="tooltipTitle"
						:height="height"
						:duration="0"
						hide-legend
					>
						<template v-if="ranks" #tooltip="{ values: point }">
							<span
								v-if="point"
								class="rounded-lg bg-inverted px-3 py-2 text-inverted"
								>{{ point.label }} {{ formatValue(point.value) }}</span
							>
						</template>
					</LineChart>
					<BarChart
						v-else
						v-bind="cartesianAxes"
						:data="points"
						:theme="chartTheme"
						:categories="series"
						:tooltip-title-formatter="tooltipTitle"
						:height="height"
						:duration="0"
						:hide-x-axis="isRating"
						hide-legend
					/>
				</ClientOnly>
			</div>
		</div>
		<dl
			class="chart-legend"
			:class="{
				'ratings-legend': isRatingDonut,
				'surface-bars': surfaces,
				'player-ratings': chart.id === 'your-voting-fingerprint',
			}"
		>
			<div
				v-for="(point, index) in points.filter((p) => !player || p.value !== 0)"
				:key="point.label"
				class="chart-stat"
				data-enter="row"
				:style="{ '--delay': `${(index % 6) * 60}ms` }"
			>
				<dt>
					<img
						v-if="medalAsset(point.label)"
						:src="medalAsset(point.label)"
						width="30"
						height="30"
						alt=""
					/>
					<span
						v-else-if="point.rating"
						class="rating-icon"
						:style="{ '--rating-fill': point.rating.fill, color: point.rating.ink }"
						aria-hidden="true"
					>
						<TablerIcon :name="point.rating.icon" />
					</span>
					<span
						v-else-if="isDonut"
						class="swatch"
						:style="{ backgroundColor: categories[String(index)]?.color }"
						aria-hidden="true"
					/>
					<span :class="{ 'sr-only': point.rating && !isRatingDonut }"
						>{{ point.rating?.label ?? splitGameName(point.label).name
						}}<small v-if="splitGameName(point.label).ids" class="game-id">{{
							splitGameName(point.label).ids
						}}</small
						><template v-if="isFunnel && index < points.length - 1">
							or better</template
						></span
					>
				</dt>
				<dd>{{ formatValue(point.value) }}</dd>
				<div v-if="surfaces" aria-hidden="true" class="surface-distance">
					<span :style="{ width: `${(100 * point.value) / maxDistance}%` }" />
				</div>
			</div>
		</dl>
	</div>
	<UnsoapedMetrics
		v-if="chart.metrics?.length && chart.style !== 'calendar'"
		:class="{ 'activity-card': activityCard }"
		:grouped="activityCard"
		:data-enter="activityCard ? 'card' : undefined"
		:metrics="chart.metrics"
	/>
	<section v-if="chart.ranking" class="chart-ranking">
		<h4>{{ chart.ranking.title }}</h4>
		<p v-if="chart.ranking.description">{{ chart.ranking.description }}</p>
		<UnsoapedRanking :rows="chart.ranking.rows" :label="chart.ranking.title" />
	</section>
</template>

<style scoped>
.game-id {
	display: block;
	font-size: 0.75em;
	font-weight: 600;
}
.activity-card {
	background: color-mix(in srgb, var(--scene-fg) 7%, var(--scene-bg));
	padding: clamp(1rem, 2vw, 2rem);
	border-radius: 1.4rem;
	margin-top: 0.5rem;
}
.data-chart {
	display: grid;
	gap: 0.85rem;
}
.distribution-chart {
	grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
	align-items: center;
}
.chart-plot {
	block-size: 250px;
	min-width: 0;
}
.funnel-plot {
	block-size: 320px;
}
.chart-viewport {
	min-width: 0;
}
.data-chart:has(.month-viewport) {
	container: months / inline-size;
}
.race-plot {
	block-size: clamp(18rem, 51svh, 42rem);
}
.surface-bars.chart-legend {
	grid-template-columns: minmax(0, 1fr);
	min-height: 65svh;
	align-content: space-evenly;
}
.surface-bars .chart-stat {
	display: grid;
	grid-template-columns: 1fr auto;
	gap: 0.5rem;
}
.surface-bars .chart-stat :is(dt, dd) {
	font-size: clamp(1.1rem, 2vw, 1.75rem);
}
.surface-distance {
	grid-column: 1/-1;
	height: clamp(0.6rem, 1.45svh, 1.1rem);
	background: color-mix(in srgb, currentColor 10%, transparent);
	border-radius: 1rem;
}
.surface-distance span {
	display: block;
	height: 100%;
	background: currentColor;
	border-radius: inherit;
}

.chart-legend {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr));
	gap: 0 1.2rem;
}
.month-viewport + .chart-legend {
	grid-template-columns: repeat(2, minmax(0, 1fr));
}
@container months (min-width: 30rem) {
	.month-viewport + .chart-legend {
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}
}
@container months (min-width: 40rem) {
	.month-viewport + .chart-legend {
		grid-template-columns: repeat(4, minmax(0, 1fr));
	}
}
@container months (min-width: 60rem) {
	.month-viewport + .chart-legend {
		grid-template-columns: repeat(6, minmax(0, 1fr));
	}
}
.ratings-legend {
	grid-template-columns: minmax(0, 1fr);
}
.chart-ranking {
	margin-block-start: 0.75rem;
}
.chart-ranking h4 {
	font-size: clamp(1.25rem, 3vw, 1.75rem);
	font-weight: 800;
}
.chart-ranking p {
	margin-block-end: 0.6rem;
}
.chart-stat {
	display: flex;
	justify-content: space-between;
	align-items: center;
	gap: 0.6rem;
	padding-block: 0.55rem;
}
.chart-stat dt {
	display: flex;
	align-items: center;
	gap: 0.35rem;
	font-size: 0.875rem;
}
.chart-stat dd {
	font-weight: 800;
	font-variant-numeric: tabular-nums;
}
.rating-icon {
	display: inline-grid;
	flex: none;
	place-items: center;
	inline-size: 2rem;
	block-size: 2rem;
	border-radius: 50%;
	background: color-mix(in srgb, var(--rating-fill) 75%, var(--scene-bg));
}
.ratings-legend .rating-icon {
	background: var(--rating-fill);
}
.player-ratings .rating-icon {
	background: color-mix(in srgb, var(--rating-fill) 65%, white);
}
.swatch {
	flex: 0 0 0.65rem;
	height: 0.65rem;
	border-radius: 50%;
}
@media (max-width: 46rem) {
	.distribution-chart {
		grid-template-columns: minmax(0, 1fr);
	}
}
</style>
