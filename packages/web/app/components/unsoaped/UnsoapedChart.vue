<script setup lang="ts">
import { formatMetric } from '#shared/unsoaped/format'
import type { UnsoapedBlock } from '#shared/unsoaped/schema'

const props = defineProps<{ chart: Extract<UnsoapedBlock, { type: 'chart' }> }>()
const extremes = shallowRef(false)
const points = computed(() => {
	if (!extremes.value) return props.chart.points
	const sorted = [...props.chart.points].sort((a, b) => a.value - b.value)
	return sorted.filter((_, index) => index === 0 || index === sorted.length - 1)
})
const max = computed(() => Math.max(1, ...points.value.map((point) => point.value)))
const colours: Record<string, string> = {
	Concrete: '#777d84', Grass: '#487d37', Asphalt: '#343941', Ice: '#357a9d',
	Orange: '#c95f17', Yellow: '#eec92b', Purple: '#7548a3', Other: '#536574',
}
const labels = computed(() => points.value.map((point) => formatMetric({ ...point, unit: props.chart.unit })))
</script>

<template>
	<div class="data-chart" :class="`chart-${chart.style}`">
		<button v-if="chart.style === 'scale'" class="scale-toggle" type="button" :aria-pressed="extremes" @click="extremes = !extremes">Compare smallest and largest</button>
		<template v-if="chart.style === 'calendar'">
			<div class="heatmap" aria-hidden="true">
				<span
					v-for="point in chart.points"
					:key="point.label"
					class="heat-square"
					:style="{ opacity: point.value ? .22 + (point.value / max) * .78 : .12 }"
					:title="`${point.label} · ${point.value} records`"
				/>
			</div>
			<details class="calendar-data">
				<summary>Daily record counts</summary>
				<dl>
					<div v-for="(point, index) in points" :key="point.label">
						<dt>{{ formatMetric({ label: '', unit: 'date', value: point.label }) }}</dt>
						<dd>{{ labels[index] }}</dd>
					</div>
				</dl>
			</details>
		</template>
		<ul v-else class="chart-list">
			<li v-for="(point, index) in points" :key="point.label" class="chart-point">
				<span v-if="chart.style === 'wheels'" class="wheel-set" aria-hidden="true">
					<i v-for="wheel in 4" :key="wheel" class="wheel" :class="{ 'wheel-up': wheel > index }" />
				</span>
				<span class="point-label">{{ point.label }}</span>
				<span class="chart-bar" aria-hidden="true" :style="{ '--size': `${(point.value / max) * 100}%`, '--paint': colours[point.label] }"><i /></span>
				<strong class="point-value">{{ labels[index] }}</strong>
			</li>
		</ul>
	</div>
	<UnsoapedMetrics v-if="chart.metrics" :metrics="chart.metrics" />
</template>

<style scoped>
.data-chart { margin-block: .4rem 1.1rem; }
.scale-toggle { border: 1px solid currentColor; padding: .35rem .65rem; margin-bottom: .65rem; cursor: pointer; }
.chart-list { display: grid; gap: .44rem; }
.chart-point { display: grid; grid-template-columns: minmax(5.5rem, 1fr) 2fr auto; align-items: center; gap: .55rem; font-size: .77rem; }
.point-label { font-weight: 730; }
.point-value { font-variant-numeric: tabular-nums; }
.chart-bar { display: block; min-width: 0; height: .64rem; background: color-mix(in srgb, currentColor 12%, transparent); }
.chart-bar i { display: block; width: var(--size); height: 100%; background: currentColor; transform-origin: left center; }
.chart-months .chart-list { grid-template-columns: repeat(6,minmax(0,1fr)); gap: .5rem; }
.chart-months .chart-point { display: grid; grid-template-columns: 1fr; text-align: center; gap: .2rem; }
.chart-months .chart-bar { height: 4.5rem; display: flex; align-items: end; }
.chart-months .chart-bar i { width: 100%; height: var(--size); transform-origin: center bottom; }
.chart-months .point-value { font-size: clamp(.55rem,1.3vw,.73rem); }
.chart-paints .chart-bar i { background: var(--paint, currentColor); }
.chart-wheels .chart-point { grid-template-columns: auto minmax(4rem,1fr) 2fr auto; }
.wheel-set { display: flex; gap: .13rem; }
.wheel { width: .56rem; height: .56rem; border: 1px solid currentColor; border-radius: 50%; background: currentColor; }
.wheel-set .wheel-up { background: transparent; transform: translateY(-.22rem); }
.heatmap { display: grid; grid-auto-flow: column; grid-template-rows: repeat(7, 1fr); grid-auto-columns: minmax(0, 1fr); gap: min(.2vw, 3px); }
.heat-square { display: block; background: currentColor; aspect-ratio: 1; }
.calendar-data { font-size: .79rem; margin-block: .65rem; }
.calendar-data summary { cursor: pointer; text-decoration: underline; }
.calendar-data dl { display: grid; grid-template-columns: repeat(auto-fit,minmax(7rem,1fr)); gap: .5rem; margin-block: .75rem; }
@supports (animation-timeline: view()) {
	@media (prefers-reduced-motion: no-preference) {
		.chart-bar i { animation: horizontal-bar linear both; animation-timeline: view(); animation-range: entry 0% cover 25%; }
		.chart-months .chart-bar i { animation-name: vertical-bar; }
	}
}
@keyframes horizontal-bar { from { transform: scaleX(.05); } to { transform: scaleX(1); } }
@keyframes vertical-bar { from { transform: scaleY(.05); } to { transform: scaleY(1); } }
</style>
