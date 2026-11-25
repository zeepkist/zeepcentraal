<script setup lang="ts">
import { computed } from 'vue'
import { useGraphicLabel } from '~/composables/useGraphicLabel'
import type { GraphicPointResult } from '~/utils/graphic2d'

const props = defineProps<{
	point: GraphicPointResult
	width: number
	height: number
	format: (value: number) => string
}>()

const bounds = computed(() => ({
	left: 2,
	top: 0,
	right: Math.max(2, props.width - 2),
	bottom: props.height,
}))
const { element: horizontalElement, placement: horizontalPlacement } = useGraphicLabel(() => ({
	anchor: { x: props.point.x, y: props.point.center.y + 10 },
	horizontal: 'center',
	vertical: 'graduation',
	bounds: bounds.value,
	text: props.format(props.point.value.x),
}))
const { element: verticalElement, placement: verticalPlacement } = useGraphicLabel(() => ({
	anchor: { x: props.point.center.x - 10, y: props.point.y },
	horizontal: 'end',
	vertical: 'center',
	bounds: bounds.value,
	text: props.format(props.point.value.y),
}))
</script>

<template>
	<g xmlns="http://www.w3.org/2000/svg">
		<line :x1="point.x" :y1="point.center.y - 5" :x2="point.x" :y2="point.center.y + 5" stroke="currentColor" fill="none"/>
		<line :x1="point.center.x - 5" :y1="point.y" :x2="point.center.x + 5" :y2="point.y" stroke="currentColor" fill="none"/>
		<line :x1="point.x" :y1="point.center.y + 5" :x2="point.x" :y2="point.y" stroke="currentColor" class="text-gray" stroke-dasharray="5 5" fill="none"/>
		<line :x1="point.center.x + 5" :y1="point.y" :x2="point.x" :y2="point.y" stroke="currentColor" class="text-gray" stroke-dasharray="5 5" fill="none"/>
		<circle :cx="point.x" :cy="point.y" r="2" fill="currentColor"/>
		<rect v-if="horizontalPlacement" :x="horizontalPlacement.backdrop.x" :y="horizontalPlacement.backdrop.y"
		      :width="horizontalPlacement.backdrop.w" :height="horizontalPlacement.backdrop.h" fill="#000" opacity=".5"/>
		<text ref="horizontalElement" :x="horizontalPlacement?.textX ?? 0" :y="horizontalPlacement?.textY ?? 0"
		      :visibility="horizontalPlacement ? 'visible' : 'hidden'" fill="currentColor" class="font-serif">
			{{ format(point.value.x) }}
		</text>
		<rect v-if="verticalPlacement" :x="verticalPlacement.backdrop.x" :y="verticalPlacement.backdrop.y"
		      :width="verticalPlacement.backdrop.w" :height="verticalPlacement.backdrop.h" fill="#000" opacity=".5"/>
		<text ref="verticalElement" :x="verticalPlacement?.textX ?? 0" :y="verticalPlacement?.textY ?? 0"
		      :visibility="verticalPlacement ? 'visible' : 'hidden'" fill="currentColor" class="font-serif">
			{{ format(point.value.y) }}
		</text>
	</g>
</template>
