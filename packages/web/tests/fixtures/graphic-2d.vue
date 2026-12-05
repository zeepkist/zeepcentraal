<script setup lang="ts">
import { onMounted, reactive, useTemplateRef } from 'vue'
import Graphic2dBase from '../../app/components/utils/Graphic2dBase.vue'
import { PointerCaptureHandler } from '../../app/utils/pointerCaptureHandler'

const graphic = useTemplateRef<InstanceType<typeof Graphic2dBase>>('graphic')
const handle = useTemplateRef<SVGRectElement>('handle')
const position = reactive({ x: 10, y: -10 })

class DragHandler extends PointerCaptureHandler {
	constructor(el: Element, zero: Element) {
		super(el, zero, 10, 10)
	}

	protected enterCapture() {}
	protected exitCapture() {}
	protected applyPosition(x: number, y: number) {
		position.x = x
		position.y = y
	}
}

onMounted(() => {
	if (!handle.value || !graphic.value?.systemZero) throw new Error('Missing graphic fixture elements')
	new DragHandler(handle.value, graphic.value.systemZero)
})
</script>

<template>
	<div style="width: 500px">
		<Graphic2dBase ref="graphic" data-testid="default" :width="500" :height="300">
			<rect
				ref="handle"
				data-testid="handle"
				:x="250 + position.x - 10"
				:y="150 + position.y - 10"
				width="20"
				height="20"
				fill="orange"
			/>
		</Graphic2dBase>
		<output data-testid="position">{{ position.x }},{{ position.y }}</output>
	</div>
	<div style="width: 300px">
		<Graphic2dBase data-testid="graduations" :width="300" :height="300" show-graduations />
		<Graphic2dBase data-testid="hidden" :width="300" :height="300" :show-grid="false" :show-zero="false" />
		<Graphic2dBase data-testid="graduations-without-grid" :width="300" :height="300" show-graduations :show-grid="false" :show-zero="false" />
	</div>
</template>

<style scoped>
svg {
	width: 100%;
	height: auto;
}
</style>
