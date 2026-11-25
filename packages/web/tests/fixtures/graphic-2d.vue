<script setup lang="ts">
import { computed, onMounted, reactive, ref, useTemplateRef } from 'vue'
import Graphic2dBase from '../../app/components/utils/Graphic2dBase.vue'
import Graphic2dInteractive from '../../app/components/utils/Graphic2dInteractive.vue'
import IntegerInput from '../../app/components/utils/IntegerInput.vue'
import type { Graphic, GraphicPointResult } from '../../app/utils/graphic2d'
import { buildGraphic } from '../../app/utils/mathComputations'
import { PointerCaptureHandler } from '../../app/utils/pointerCaptureHandler'

const graphic = useTemplateRef<InstanceType<typeof Graphic2dBase>>('graphic')
const handle = useTemplateRef<SVGRectElement>('handle')
const position = reactive({ x: 10, y: -10 })
const options = reactive({ hMargin: 30, vMargin: 20, hOffset: 40, vOffset: -20, hScale: 2, vScale: 0.5 })
const longLabel = ref('An exceptionally long axis label that exceeds the entire width of this graphic')
const graphFactor = ref(2)
const selected = ref<GraphicPointResult>()
const showInteractive = ref(true)
const largeGraphicWidth = ref(24000)
const largeGraphic = buildGraphic({ minX: 0, maxX: 152345698, minY: 0, maxY: 1, point: () => 0 }, 200, 200)
const integer = ref(0)
const testGraphic = computed<Graphic>(() => {
	const factor = graphFactor.value
	const pointSvg = (x: number): GraphicPointResult => ({
		x, y: 120 - x / 4, center: { x: 200, y: 100 }, value: { x, y: x * factor },
	})
	return {
		props: { width: 400, height: 200 },
		paths: [{ d: 'M0 120L400 20', class: 'text-white' }],
		point: pointSvg,
		pointSvg,
	}
})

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
	<div>
		<label for="integer-fixture">Integer</label>
		<IntegerInput id="integer-fixture" v-model="integer" data-testid="integer-input" :min="-10" :max="20" :fast-step="5" />
		<output data-testid="integer-value">{{ integer }}</output>
		<button data-testid="set-integer" type="button" @click="integer = -7">Set integer</button>
	</div>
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
		<Graphic2dBase data-testid="vertical-descender" :width="300" :height="300" :v-margin="30" :v-axis-label="'y'" />
	</div>
	<div style="width: 200px">
		<Graphic2dBase data-testid="large-values" v-bind="largeGraphic.props" />
		<Graphic2dBase data-testid="large-graphic" :width="largeGraphicWidth" :height="200" show-graduations />
		<button data-testid="resize-large-graphic" type="button" @click="largeGraphicWidth = 9000">Resize graphic</button>
	</div>
	<div style="width: 200px">
		<Graphic2dInteractive v-if="showInteractive" data-testid="interactive-one" :graphic="testGraphic" :current-point="testGraphic.point(150)" :format="String" @select="selected = $event">
			<circle data-testid="interactive-slot" cx="30" cy="30" r="3" />
		</Graphic2dInteractive>
		<Graphic2dInteractive data-testid="interactive-two" :graphic="testGraphic" :current-point="testGraphic.point(100)" :format="String" />
		<output data-testid="selected-point">{{ selected ? `${selected.value.x},${selected.value.y}` : 'none' }}</output>
		<button data-testid="change-graph" type="button" @click="graphFactor = 3">Change graphic</button>
		<button data-testid="toggle-graph" type="button" @click="showInteractive = !showInteractive">Toggle graphic</button>
	</div>
	<div style="width: 500px">
		<Graphic2dBase
			data-testid="custom"
			:width="500"
			:height="300"
			v-bind="options"
			show-graduations
			h-axis-label="Distance"
			:v-axis-label="'Altitude'"
			h-axis-color="#123456"
			:v-axis-color="'#abcdef'"
			center-color="#fedcba"
		/>
		<button type="button" data-testid="update" @click="Object.assign(options, { hMargin: 120, vMargin: 60, hOffset: -10, vOffset: 30, hScale: 3, vScale: 2 })">
			Update
		</button>
	</div>
	<div style="width: 300px">
		<Graphic2dBase data-testid="long-labels" :width="300" :height="300" :h-axis-label="longLabel" :v-axis-label="longLabel" :h-offset="-130" :v-offset="-130" />
		<button type="button" data-testid="shorten-label" @click="longLabel = 'Short'">Shorten</button>
	</div>
</template>

<style scoped>
svg {
	width: 100%;
	height: auto;
}
</style>
