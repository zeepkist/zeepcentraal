<script setup lang="ts">
import {computed, onMounted, ref, toValue, useId, watchEffect } from 'vue';
import { useGraphicLabel } from '~/composables/useGraphicLabel'
import {
  GraduationBuilder,
  GraduationUpdate,
  getBounds,
  getCenter,
  getGridBounds,
  graphic2dConstants, 
  majorGridStep,
  makeGridPath,
  type Rect2,
  type Vector2
} from "~/utils/graphic2d.ts";

// Duplicate here because of missing `fs` option provided to `compileScript` for imported types with defineProps.
type Graphic2DProps = {
  width: number
  height: number
  showGraduations?: boolean
  showGrid?: boolean
  showZero?: boolean
  hAxisLabel?: string
  vAxisLabel?: string
  hAxisColor?: string
  vAxisColor?: string
  centerColor?: string
  hScale?: number
  vScale?: number
  hMargin?: number
  vMargin?: number
  hOffset?: number
  vOffset?: number
}
const props = withDefaults(defineProps<Graphic2DProps>(), {
  showGraduations: false,
  showGrid: true,
  showZero: true,
  hAxisLabel: graphic2dConstants.xLabel,
  vAxisLabel: graphic2dConstants.zLabel,
  hAxisColor: graphic2dConstants.xColor,
  vAxisColor: graphic2dConstants.zColor,
  centerColor: graphic2dConstants.yColor,
  hScale: 1,
  vScale: 1,
  hMargin: 10,
  vMargin: 10,
  hOffset: 0,
  vOffset: 0,
});

const smallSteps = 20,
    graduationsId = useId(),
    size = computed<Vector2>(() => ({x: props.width, y: props.height})),
    scale = computed<Vector2>(() => ({x: props.hScale, y: props.vScale})),
    margin = computed<Vector2>(() => ({x: props.hMargin, y: props.vMargin})),
    offset = computed<Vector2>(() => ({x: props.hOffset, y: props.vOffset})),
    viewBox = computed(() => `0 0 ${props.width} ${props.height}`),
    center = computed<Vector2>(() => getCenter(size.value, offset.value)),
    boundaries = computed<Rect2>(() => getBounds(size.value, margin.value)),
    gridBounds = computed<Rect2>(() => getGridBounds(center.value, boundaries.value)),
    hAxis = computed(() => `M${boundaries.value.left} ${center.value.y}H${boundaries.value.right}l-5 5m0-10l5 5`),
    vAxis = computed(() => `M${center.value.x} ${boundaries.value.bottom}V${boundaries.value.top}l-5 5m10 0l-5 -5`),
    gridSmall = computed(() => makeGridPath(center.value, gridBounds.value, smallSteps, (i) => i % majorGridStep === 0)),
    gridMedium = computed(() => makeGridPath(center.value, gridBounds.value, majorGridStep, () => false)),
    graduationsH = ref<Graduation[]>([]),
    graduationsV = ref<Graduation[]>([]),
    root = ref<SVGSVGElement | undefined>(undefined),
    systemZero = ref<Element | undefined>(undefined),
    numberFormat = ref<Intl.NumberFormat | undefined>(undefined)

const labelBounds = computed<Rect2>(() => ({ left: 2, top: 0, right: Math.max(2, props.width - 2), bottom: props.height }))
const { element: hLabelElement, placement: hLabelPlacement } = useGraphicLabel(() => ({
  anchor: { x: boundaries.value.right, y: center.value.y + 10 },
  horizontal: 'end', vertical: 'graduation', bounds: labelBounds.value, text: props.hAxisLabel,
  lastCharacterInRightMargin: boundaries.value.right,
}))
const { element: vLabelElement, placement: vLabelPlacement } = useGraphicLabel(() => ({
  anchor: { x: center.value.x - 10, y: Math.max(0, boundaries.value.top - 1) },
  horizontal: 'end', vertical: 'bottom',
  bounds: { ...labelBounds.value, top: Number.NEGATIVE_INFINITY }, text: props.vAxisLabel,
}))
const { element: zeroElement, placement: zeroPlacement } = useGraphicLabel(() =>
  props.showZero || props.showGraduations ? {
    anchor: { x: center.value.x - 10, y: center.value.y + 10 },
    horizontal: 'end', vertical: 'graduation', bounds: labelBounds.value, text: '0',
  } : undefined,
)

function format(n: number): string {
  return numberFormat.value?.format(n) ?? ''
}

watchEffect(() => {
  const _size = toValue(size),
      _scale = toValue(scale),
      _center = toValue(center),
      _boundaries = toValue(gridBounds)
  const rect = root.value?.getBoundingClientRect();
  if (!rect || !props.showGraduations) {
    return
  }
  const ratio: Vector2 = {x: _size.x / rect.width, y: _size.y / rect.height};
  const builder = new GraduationBuilder(_size, _scale, _center, _boundaries)
  graduationsH.value.splice(0, graduationsH.value.length, ...builder.makeHGraduations(majorGridStep))
  graduationsV.value.splice(0, graduationsV.value.length, ...builder.makeVGraduations(majorGridStep))
  const updater = new GraduationUpdate(_center, ratio)
  requestAnimationFrame(updater.update.bind(updater, graduationsId, graduationsH.value, graduationsV.value))
})

defineExpose({
  systemZero,
})

onMounted(() => {
  numberFormat.value = new Intl.NumberFormat(navigator.languages ?? navigator.language ?? 'en-US')
})
</script>

<template>
  <svg xmlns="http://www.w3.org/2000/svg" :width="width" :height="height" :viewBox="viewBox"
       class="w-full h-auto select-none" aria-hidden="true" ref="root">
    <rect :x="center.x" :y="center.y" width="0" height="0" fill="transparent" ref="systemZero"/>
    <g stroke-width="1" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <g v-if="showGrid">
        <path :d="gridSmall" stroke="currentColor" class="text-gray-700"/>
        <path :d="gridMedium" stroke="currentColor" class="text-gray-500"/>
        <g v-if="showGraduations">
          <path :d="graduationsH.map(i => i.path).join('')" :stroke="props.hAxisColor"/>
          <path :d="graduationsV.map(i => i.path).join('')" :stroke="props.vAxisColor"/>
        </g>
      </g>
      <path :d="hAxis" :stroke="props.hAxisColor"/>
      <path :d="vAxis" :stroke="props.vAxisColor"/>
    </g>
    <circle :cx="center.x" :cy="center.y" r="2" :fill="props.centerColor"/>
    <text ref="hLabelElement" :x="hLabelPlacement?.textX ?? 0" :y="hLabelPlacement?.textY ?? 0"
          :visibility="hLabelPlacement ? 'visible' : 'hidden'" :fill="props.hAxisColor" class="font-serif">{{ props.hAxisLabel }}</text>
    <text ref="vLabelElement" :x="vLabelPlacement?.textX ?? 0"
          :y="vLabelPlacement ? vLabelPlacement.textY + vLabelPlacement.backdrop.h / 4 : 0"
          :visibility="vLabelPlacement ? 'visible' : 'hidden'" :fill="props.vAxisColor" class="font-serif">{{ props.vAxisLabel }}</text>
    <text ref="zeroElement" :x="zeroPlacement?.textX ?? 0" :y="zeroPlacement?.textY ?? 0"
          :visibility="zeroPlacement ? 'visible' : 'hidden'" fill="white" class="font-serif" v-if="showZero || showGraduations">
      0
    </text>
    <g v-if="showGraduations">
      <g v-for="g in graduationsH" key="g.text">
        <rect :x="g.backdrop.x" :y="g.backdrop.y" :width="g.backdrop.w" :height="g.backdrop.h" fill="#000"
              opacity=".5"/>
        <text :id="`${graduationsId}_v_${g.value.toFixed()}`"
              :x="g.textX" :y="g.textY" :fill="props.hAxisColor" class="font-serif">{{ format(g.value) }}
        </text>
      </g>
      <g v-for="g in graduationsV" key="g.text">
        <rect :x="g.backdrop.x" :y="g.backdrop.y" :width="g.backdrop.w" :height="g.backdrop.h" fill="#000"
              opacity=".5"/>
        <text :id="`${graduationsId}_h_${g.value.toFixed()}`"
              :x="g.textX" :y="g.textY" :fill="props.vAxisColor" class="font-serif">{{ format(g.value) }}
        </text>
      </g>
    </g>
    <slot/>
  </svg>
</template>
