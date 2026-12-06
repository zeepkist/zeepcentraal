<script setup lang="ts">
import { MEDALS } from '~/utils/medals'
import { formatMetric } from './format'
import type { UnsoapedBlock } from './story-schema'

const props = defineProps<{ chart: Extract<UnsoapedBlock, { type: 'chart' }> }>()
const extremes = shallowRef(false)
const points = computed(() => {
	if (!extremes.value) return props.chart.points
	const sorted = [...props.chart.points].sort((a, b) => a.value - b.value)
	return sorted.filter((_, index) => index === 0 || index === sorted.length - 1)
})
const isLine = computed(() => ['months', 'line'].includes(props.chart.style))
const isDonut = computed(() => ['paints', 'wheels'].includes(props.chart.style))
const chartTheme = {
	axis: { tickColor: 'var(--scene-fg)', labelColor: 'var(--scene-fg)' },
	grid: { color: 'color-mix(in srgb,var(--scene-fg) 24%,transparent)' },
	legend: { color: 'var(--scene-fg)' },
}
const palette = ['#55349d', '#166384', '#bc521a', '#b52d6a', '#47651a', '#92700e', '#614677', '#365863']
const paint: Record<string, string> = {
	Concrete: '#777d84', Grass: '#487d37', Asphalt: '#343941', Ice: '#357a9d',
	Orange: '#c95f17', Yellow: '#eec92b', Purple: '#7548a3', Other: '#536574',
}
const categories = computed(() =>
	Object.fromEntries(points.value.map((point, index) => [
		String(index),
		{ name: point.label, color: paint[point.label] ?? palette[index % palette.length] ?? '#55349d' },
	])),
)
const series = computed(() => ({ value: { name: props.chart.title, color: 'var(--scene-fg)' } }))
const values = computed(() => points.value.map(({ value }) => value))
const dayOrder = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const calendar = computed(() => {
	const first = points.value[0]
	const offset = first ? (new Date(first.label).getUTCDay() + 6) % 7 : 0
	return points.value.map((point, index) => ({
		date: point.label,
		week: Math.floor((index + offset) / 7) + 1,
		day: dayOrder[(index + offset) % 7] ?? 'Mon',
		value: point.value,
	}))
})
function formatAxis(index: number) {
	return points.value[index]?.label ?? ''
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
		<button v-if="chart.style === 'scale'" class="scale-toggle" type="button" :aria-pressed="extremes" @click="extremes = !extremes">Compare smallest and largest</button>
		<div class="chart-plot" :class="{ 'calendar-plot': chart.style === 'calendar' }">
			<ClientOnly>
				<HeatmapChart
					v-if="chart.style === 'calendar'"
					:data="calendar"
					:theme="chartTheme"
					x-axis="week"
					y-axis="day"
					value-key="value"
					:row-order="dayOrder"
					:height="146"
					:color-range="['#ecf3ff', '#331e73']"
					:x-label-every="8"
					:cell-gap="1"
				/>
				<DonutChart v-else-if="isDonut" :data="values" :theme="chartTheme" :categories="categories" :height="234" :duration="0" hide-legend />
				<LineChart v-else-if="isLine" :data="points" :theme="chartTheme" :categories="series" :y-axis="['value']" :x-formatter="formatAxis" :y-formatter="formatValue" :height="234" :duration="0" hide-legend />
				<BarChart v-else :data="points" :theme="chartTheme" :categories="series" :y-axis="['value']" :x-formatter="formatAxis" :y-formatter="formatValue" :height="234" :duration="0" hide-legend />
			</ClientOnly>
		</div>
		<dl v-if="chart.style !== 'calendar'" class="chart-legend">
			<div v-for="(point, index) in points" :key="point.label" class="chart-stat">
				<dt>
					<img v-if="medalAsset(point.label)" :src="medalAsset(point.label)" width="30" height="30" alt="">
					<span v-else-if="isDonut" class="swatch" :style="{ backgroundColor: categories[String(index)]?.color }" aria-hidden="true" />
					{{ point.label }}
				</dt>
				<dd>{{ formatValue(point.value) }}</dd>
			</div>
		</dl>
		<details v-else class="calendar-data">
			<summary>Daily record counts</summary>
			<dl>
				<div v-for="point in points" :key="point.label">
					<dt>{{ formatMetric({ label: '', unit: 'date', value: point.label }) }}</dt>
					<dd>{{ formatValue(point.value) }}</dd>
				</div>
			</dl>
		</details>
	</div>
	<UnsoapedMetrics v-if="chart.metrics" :metrics="chart.metrics" />
</template>

<style scoped>
.data-chart { display: grid; gap: .85rem; }
.distribution-chart { grid-template-columns: minmax(0,1fr) minmax(0,1fr); align-items: center; }
.chart-plot {
	block-size: 234px;
	min-width: 0;
}
.calendar-plot { position: relative; block-size: 13.5rem; overflow-x: clip; }
.chart-legend { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,9rem),1fr)); gap: 0 1.2rem; }
.chart-stat { display: flex; justify-content: space-between; align-items: center; gap: .6rem; padding-block: .55rem; border-block-end: 1px solid color-mix(in srgb,currentColor 24%,transparent); }
.chart-stat dt { display: flex; align-items: center; gap: .35rem; font-size: .875rem; }
.chart-stat dd { font-weight: 800; font-variant-numeric: tabular-nums; }
.swatch { flex: 0 0 .65rem; height: .65rem; border-radius: 50%; }
.scale-toggle { justify-self: start; border-block-end: 1px solid currentColor; cursor: pointer; }
.calendar-data { font-size: .85rem; }
.calendar-data summary { cursor: pointer; text-decoration: underline; }
.calendar-data dl { display: grid; grid-template-columns: repeat(auto-fit,minmax(7rem,1fr)); gap: .5rem; margin-block: .75rem; }
@media (max-width: 46rem) {
	.distribution-chart { grid-template-columns: minmax(0,1fr); }
}
</style>
