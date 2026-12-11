<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { dimensionFits } from '~/utils/distanceSensor'

const props = defineProps<{
	startX: number
	startY: number
	offsetX: number
	offsetY: number
	length: number
	angle: number
	label: string
	axis: 'x' | 'z'
	width: number
	height: number
}>()

const text = ref<SVGTextElement>()
const textWidth = ref(0)
const textHeight = 8
const backdropPaddingX = 2
const backdropPaddingY = 1
let resizeObserver: ResizeObserver | undefined
let alive = false

async function measure() {
	await nextTick()
	if (alive && text.value) textWidth.value = text.value.getComputedTextLength()
}

onMounted(() => {
	alive = true
	void measure()
	resizeObserver = new ResizeObserver(() => void measure())
	if (text.value) resizeObserver.observe(text.value)
	void document.fonts.ready.then(() => measure())
	document.fonts.addEventListener('loadingdone', measure)
})
onBeforeUnmount(() => {
	alive = false
	resizeObserver?.disconnect()
	document.fonts.removeEventListener('loadingdone', measure)
})
watch(() => props.label, measure)

const layout = computed(() => {
	const angle = (props.angle * Math.PI) / 180
	const ux = Math.cos(angle)
	const uy = Math.sin(angle)
	const min = Math.min(0, props.length)
	const max = Math.max(0, props.length)
	const inside = textWidth.value > 0 && dimensionFits(max - min, textWidth.value)
	const toPoint = (along: number) => ({
		x: props.startX + props.offsetX + along * ux,
		y: props.startY + props.offsetY + along * uy,
	})
	const start = toPoint(min)
	const end = toPoint(max)
	const gap = textWidth.value / 2 + 2
	const middle = (min + max) / 2
	const outsideGap = textWidth.value / 2 + 10
	const candidates = inside ? [middle] : [min - outsideGap, max + outsideGap]
	const textAngle = ((props.angle % 360) + 360) % 360
	const uprightAngle = textAngle > 90 && textAngle < 270 ? textAngle - 180 : textAngle
	const textRadians = (uprightAngle * Math.PI) / 180
	const backdropWidth = textWidth.value + 2 * backdropPaddingX
	const backdropHeight = textHeight + 2 * backdropPaddingY
	const halfX = (Math.abs(Math.cos(textRadians)) * backdropWidth + Math.abs(Math.sin(textRadians)) * backdropHeight) / 2
	const halfY = (Math.abs(Math.sin(textRadians)) * backdropWidth + Math.abs(Math.cos(textRadians)) * backdropHeight) / 2
	const overflow = (along: number) => {
		const point = toPoint(along)
		return Math.max(0, halfX - point.x) + Math.max(0, point.x + halfX - props.width)
			+ Math.max(0, halfY - point.y) + Math.max(0, point.y + halfY - props.height)
	}
	const selected = candidates.reduce((best, candidate) =>
		overflow(candidate) < overflow(best) ? candidate : best,
	)
	const point = toPoint(selected)
	const labelX = Math.max(halfX + 1, Math.min(props.width - halfX - 1, point.x))
	const labelY = Math.max(halfY + 1, Math.min(props.height - halfY - 1, point.y))
	const path = (a: number, b: number) => {
		const p = toPoint(a)
		const q = toPoint(b)
		return `M${p.x} ${p.y}L${q.x} ${q.y}`
	}
	const line = inside
		? `${path(min, middle - gap)}${path(middle + gap, max)}`
		: `${path(min - 8, max + 8)}`
	const arrow = (at: number, direction: number) => {
		const tip = toPoint(at)
		const base = toPoint(at + direction * 5)
		return `M${base.x - uy * 2} ${base.y + ux * 2}L${tip.x} ${tip.y}L${base.x + uy * 2} ${base.y - ux * 2}`
	}
	const tick = (point: { x: number; y: number }) =>
		`M${point.x - uy * 4} ${point.y + ux * 4}L${point.x + uy * 4} ${point.y - ux * 4}`
	const extension = (along: number) => {
		const p = toPoint(along)
		return `M${p.x - props.offsetX} ${p.y - props.offsetY}L${p.x} ${p.y}`
	}
	return {
		inside,
		line: `${extension(min)}${extension(max)}${line}${tick(start)}${tick(end)}${arrow(min, inside ? 1 : -1)}${arrow(max, inside ? -1 : 1)}`,
		labelX,
		labelY,
		backdropWidth,
		backdropHeight,
		uprightAngle,
	}
})
</script>

<template>
	<g xmlns="http://www.w3.org/2000/svg" :data-testid="`dimension-${axis}`" :data-placement="layout.inside ? 'inside' : 'outside'" pointer-events="none">
		<path :d="layout.line" fill="none" stroke="currentColor" stroke-width="0.8" />
		<rect
			:x="layout.labelX - layout.backdropWidth / 2"
			:y="layout.labelY - layout.backdropHeight / 2"
			:width="layout.backdropWidth"
			:height="layout.backdropHeight"
			:transform="`rotate(${layout.uprightAngle} ${layout.labelX} ${layout.labelY})`"
			fill="#000"
			opacity=".5"
		/>
		<text
			ref="text"
			:x="layout.labelX"
			:y="layout.labelY"
			:transform="`rotate(${layout.uprightAngle} ${layout.labelX} ${layout.labelY})`"
			text-anchor="middle"
			dominant-baseline="central"
			font-family="sans-serif"
			font-size="8"
			fill="currentColor"
		>{{ label }}</text>
	</g>
</template>
