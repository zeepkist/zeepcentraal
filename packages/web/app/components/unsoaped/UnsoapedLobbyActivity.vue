<script setup lang="ts">
import type { UnsoapedBlock } from './story-schema'

const props = defineProps<{ chart: Extract<UnsoapedBlock, { type: 'chart' }> }>()
const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const dateFormat = new Intl.DateTimeFormat('en-GB', {
	weekday: 'short',
	day: 'numeric',
	month: 'short',
	timeZone: 'UTC',
})
const monthFormat = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' })
const peak = computed(() => Math.max(1, ...props.chart.points.map((day) => day.value)))
const weeks = computed(() => {
	const first = props.chart.points[0]
	if (!first) return []
	const offset = (new Date(first.label).getUTCDay() + 6) % 7
	return Array.from(
		{ length: Math.ceil((offset + props.chart.points.length) / 7) },
		(_, week) => {
			const start = week * 7 - offset
			const days = props.chart.points.slice(Math.max(0, start), start + 7)
			const month =
				days.find((day) => day.label.endsWith('-01')) ?? (week === 0 ? first : undefined)
			return {
				range: [days[0], days.at(-1)]
					.map((day) => day && dateFormat.format(new Date(day.label)))
					.join(' – '),
				month: month && monthFormat.format(new Date(month.label)),
				start: Math.max(0, -start),
				label: days[0]?.label,
				total: days.reduce((sum, day) => sum + day.value, 0),
				days,
			}
		},
	)
})
const selected = ref(0)
const active = computed(() => weeks.value[selected.value])
</script>

<template>
	<UnsoapedMetrics v-if="chart.metrics" class="room-stats" :metrics="chart.metrics" />
	<section class="activity" data-enter="card">
		<h4>Rooms opened each week</h4>
		<p v-if="active" class="week-total" aria-live="polite">
			{{ active.range }}
			<strong>{{ active.total }} rooms</strong>
		</p>
		<div class="calendar">
			<div class="days" aria-hidden="true">
				<span v-for="name in dayNames" :key="name">{{ name }}</span>
			</div>
			<button
				v-for="(week, index) in weeks"
				:key="week.label"
				type="button"
				:aria-pressed="selected === index"
				:aria-label="`Week of ${week.label}, ${week.total} rooms`"
				@focus="selected = index"
				@mouseenter="selected = index"
				@click="selected = index"
			>
				<span
					v-for="(day, i) in week.days"
					:key="day.label"
					:style="{
						gridRow: week.start + i + 1,
						opacity: 0.08 + (0.92 * day.value) / peak,
					}"
					:title="`${day.label}: ${day.value} rooms`"
				/>
			</button>
		</div>
		<div class="months" aria-hidden="true">
			<span v-for="week in weeks" :key="week.label">{{ week.month }}</span>
		</div>
		<p class="legend">Fewer rooms <span /> More rooms</p>
	</section>
</template>

<style scoped>
.room-stats {
	grid-template-columns: repeat(3, minmax(0, 1fr));
	gap: 1.5rem;
}
.activity {
	margin-block: 1rem;
	padding: clamp(0.8rem, 3vw, 2rem);
	border-radius: 1.4rem;
	background: color-mix(in srgb, currentColor 7%, transparent);
}
h4 {
	font-size: clamp(1.3rem, 3vw, 2rem);
	font-weight: 850;
}
.week-total,
.months,
.legend {
	display: flex;
	justify-content: space-between;
	align-items: center;
	gap: 0.5rem;
	flex-wrap: wrap;
}
.week-total {
	margin: 0.4rem 0 1rem;
}
.calendar {
	display: grid;
	grid-template-columns: 2.2rem;
	grid-auto-flow: column;
	grid-auto-columns: 1fr;
	gap: clamp(2px, 0.4vw, 6px);
}
.days,
button {
	display: grid;
	grid-template-rows: repeat(7, clamp(1.25rem, 3vw, 2rem));
	gap: clamp(2px, 0.4vw, 6px);
}
.days {
	align-items: center;
	font-size: 0.8rem;
	font-weight: 700;
}
button {
	cursor: pointer;
}
button[aria-pressed='true'] {
	outline: 2px solid currentColor;
	outline-offset: 1px;
	border-radius: 0.25rem;
}
button span {
	border-radius: 0.2rem;
	background: currentColor;
}
.months {
	display: grid;
	grid-auto-flow: column;
	grid-auto-columns: minmax(0, 1fr);
	gap: clamp(2px, 0.4vw, 6px);
	margin: 0.6rem 0 0 calc(2.2rem + clamp(2px, 0.4vw, 6px));
	font-size: 0.8rem;
}
.months span:last-child {
	text-align: right;
	justify-self: end;
}
.legend {
	justify-content: flex-end;
	font-size: 0.8rem;
	margin-top: 1rem;
}
.legend span {
	width: 5rem;
	height: 0.8rem;
	background: linear-gradient(to right, transparent, currentColor);
}
@media (max-width: 620px) {
	.room-stats {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
}
</style>
