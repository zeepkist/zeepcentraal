<script setup lang="ts">
const props = defineProps<{ seconds: number; points: { x: number; y: number }[] }>()
const time = shallowRef(0)
const playing = shallowRef(false)
const track = computed(() => {
	let distance = 0
	return props.points.map((point, index) => {
		const previous = props.points[index - 1]
		if (previous) distance += Math.hypot(point.x - previous.x, point.y - previous.y)
		return { ...point, distance }
	})
})
const marker = computed(() => {
	const end = track.value.at(-1)
	const distance = (time.value / props.seconds) * (end?.distance ?? 0)
	const index = track.value.findIndex((point) => point.distance >= distance)
	const point = track.value[index] ?? end
	const previous = track.value[index - 1]
	if (!point || !previous) return point
	const progress = (distance - previous.distance) / (point.distance - previous.distance || 1)
	return { x: previous.x + (point.x - previous.x) * progress, y: previous.y + (point.y - previous.y) * progress }
})
let frame = 0
let previousFrame: number | undefined

function pause() {
	playing.value = false
	cancelAnimationFrame(frame)
	previousFrame = undefined
}
function tick(now: number) {
	time.value = Math.min(props.seconds, time.value + (now - (previousFrame ?? now)) / 1000)
	previousFrame = now
	if (time.value >= props.seconds) pause()
	else frame = requestAnimationFrame(tick)
}
function play() {
	if (playing.value) { pause(); return }
	if (time.value >= props.seconds) time.value = 0
	playing.value = true
	frame = requestAnimationFrame(tick)
}
onBeforeUnmount(() => { if (playing.value) pause() })
</script>

<template>
	<figure class="replay">
		<figcaption>Sample ghost replay · Track map</figcaption>
		<svg viewBox="0 0 100 100" aria-hidden="true">
			<polyline :points="points.map(({ x, y }) => `${x},${y}`).join(' ')" fill="none" stroke="currentColor" stroke-width="8" stroke-linejoin="round" stroke-linecap="round" opacity=".24" />
			<polyline :points="points.map(({ x, y }) => `${x},${y}`).join(' ')" fill="none" stroke="currentColor" stroke-width=".6" stroke-dasharray="2 2" />
			<circle v-if="marker" :cx="marker.x" :cy="marker.y" r="3" fill="currentColor" />
		</svg>
		<div class="replay-controls">
			<button type="button" @click="play">{{ playing ? 'Pause' : 'Play' }}<span class="sr-only"> ghost replay</span></button>
			<input v-model.number="time" type="range" min="0" :max="seconds" step="0.01" aria-label="Seek ghost replay">
			<output>{{ time.toFixed(2) }} s</output>
		</div>
	</figure>
</template>

<style scoped>
.replay { margin-block: 1.5rem; border: 1px solid currentColor; padding: 1rem; }
.replay svg { display: block; width: min(100%, 22rem); margin-inline: auto; }
.replay-controls { display: flex; align-items: center; gap: .7rem; }
.replay-controls button { border: 1px solid currentColor; padding: .35rem .7rem; cursor: pointer; }
.replay-controls input { flex: 1; min-width: 2rem; }
.replay-controls output { min-width: 5ch; font-variant-numeric: tabular-nums; }
</style>
