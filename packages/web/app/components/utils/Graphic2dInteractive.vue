<script setup lang="ts">
import { shallowRef, watch } from 'vue'
import type { Graphic, GraphicPointResult } from '~/utils/graphic2d'
import Graphic2dBase from './Graphic2dBase.vue'
import GraphicPoint from './GraphicPoint.vue'

const props = defineProps<{
	graphic: Graphic
	currentPoint?: GraphicPointResult
	format: (value: number) => string
}>()
const emit = defineEmits<{ select: [point: GraphicPointResult] }>()
const hoverPoint = shallowRef<GraphicPointResult>()

watch(() => props.graphic, () => {
	hoverPoint.value = undefined
})

function pointAtEvent(event: MouseEvent): GraphicPointResult | undefined {
	if (!(event.currentTarget instanceof SVGSVGElement)) return undefined
	const matrix = event.currentTarget.getScreenCTM()
	if (!matrix) return undefined
	const position = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
	return props.graphic.pointSvg(position.x)
}

function handleMove(event: MouseEvent) {
	hoverPoint.value = pointAtEvent(event)
}

function handleClick(event: MouseEvent) {
	const point = pointAtEvent(event)
	if (point) emit('select', point)
}
</script>

<template>
	<Graphic2dBase v-bind="graphic.props" @mousemove="handleMove" @mouseleave="hoverPoint = undefined" @click.prevent="handleClick">
		<g xmlns="http://www.w3.org/2000/svg">
			<path v-for="(path, index) in graphic.paths" :key="index" fill="currentColor" :d="path.d" :class="path.class"/>
			<slot/>
			<GraphicPoint v-if="currentPoint" class="text-primary" :point="currentPoint"
			              :width="graphic.props.width" :height="graphic.props.height" :format="format"/>
			<GraphicPoint v-if="hoverPoint" class="text-white" :point="hoverPoint"
			              :width="graphic.props.width" :height="graphic.props.height" :format="format"/>
		</g>
	</Graphic2dBase>
</template>
