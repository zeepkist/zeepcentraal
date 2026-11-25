<script setup lang="ts">
import {ref, useId} from 'vue';

function makeGridPath(width: number, height: number, step: number, skip: (v: number) => boolean): string {
  const xStart = width / 2;
  const yStart = height / 2;
  const hLength = width - 20;
  const vLength = height - 20;
  const path = []
  for (let i = step; yStart - i > 0; i += step) {
    if (skip(i)) {
      continue;
    }
    path.push(`M10 ${yStart - i}h${hLength}M10 ${yStart + i}h${hLength}`)
  }
  for (let i = step; xStart - i > 0; i += step) {
    if (skip(i)) {
      continue;
    }
    path.push(`M${xStart - i} 10v${vLength}M${xStart + i} 10v${vLength}`)
  }
  return path.join('')
}

type Graduation = {
  path: string;
  position: number;
  text: string;
  textX: number;
  textY: number;
}

function makeGraduationsX(width: number, height: number, step: number): Graduation[] {
  const xStart = width / 2;
  const yStart = height / 2 - 5;
  const items: Graduation[] = [];
  for (let i = step; xStart - i > 0; i += step) {
    items.push({
      path: `M${xStart - i} ${yStart}v10`,
      text: (-i).toString(),
      position: xStart - i,
      textX: width,
      textY: height
    })
    items.push({
      path: `M${xStart + i} ${yStart}v10`,
      text: i.toString(),
      position: xStart + i,
      textX: width,
      textY: height
    })
  }
  return items
}

function makeGraduationsZ(width: number, height: number, step: number): Graduation[] {
  const xStart = width / 2 - 5;
  const yStart = height / 2;
  const items: Graduation[] = [];
  for (let i = step; yStart - i > 0; i += step) {
    items.push({
      path: `M${xStart} ${yStart - i}h10`,
      position: yStart - i,
      text: i.toString(),
      textX: width,
      textY: height
    })
    items.push({
      path: `M${xStart} ${yStart + i}h10`,
      position: yStart + i,
      text: (-i).toString(),
      textX: width,
      textY: height
    })
  }
  return items
}

const props = withDefaults(defineProps<{
  width: number, height: number, showGraduations?: boolean, showGrid?: boolean, showZero?: boolean
}>(), {
  showGraduations: false, showGrid: true, showZero: true
});
const smallSteps = 20,
    mediumSteps = 100,
    graduationsId = useId(),
    viewBox = computed(() => `0 0 ${props.width} ${props.height}`),
    xAxis = computed(() => `M10 ${props.height / 2}h${props.width - 20}l-5 5m0-10l5 5`),
    zAxis = computed(() => `M${props.width / 2} ${props.height - 10}v-${props.height - 20}l-5 5m10 0l-5 -5`),
    grid20 = computed(() => makeGridPath(props.width, props.height, smallSteps, (i) => i % mediumSteps === 0)),
    grid50 = computed(() => makeGridPath(props.width, props.height, mediumSteps, () => false)),
    graduationsX = ref<Graduation[]>([]),
    graduationsZ = ref<Graduation[]>([]),
    root = ref<SVGSVGElement | undefined>(undefined),
    systemZero = ref<Element | undefined>(undefined);

watchEffect(() => {
  const width = props.width;
  const height = props.height;
  const rect = root.value?.getBoundingClientRect();
  if (!rect || !props.showGraduations) {
    return
  }
  const xRatio = width / rect.width;
  const yRatio = height / rect.height;
  graduationsX.value.splice(0, graduationsX.value.length, ...makeGraduationsX(width, height, mediumSteps))
  graduationsZ.value.splice(0, graduationsZ.value.length, ...makeGraduationsZ(width, height, mediumSteps))
  requestAnimationFrame(() => {
    const right = width / 2 - 10
    const top = height / 2 + 10
    graduationsX.value.forEach((g: Graduation) => {
      const el = document.getElementById(`${graduationsId}_x_${g.text}`) as Element | null;
      if (el) {
        const rect = el.getBoundingClientRect()
        g.textX = g.position - xRatio * rect.width / 2
        g.textY = top + yRatio * rect.height / 2
      }
    })
    graduationsZ.value.forEach((g: Graduation) => {
      const el = document.getElementById(`${graduationsId}_y_${g.text}`) as Element | null;
      if (el) {
        const rect = el.getBoundingClientRect()
        g.textX = right - xRatio * rect.width
        g.textY = g.position + yRatio * rect.height / 4
      }
    })
  })
})

defineExpose({
  systemZero,
})
</script>

<template>
  <svg xmlns="http://www.w3.org/2000/svg" :width="width" :height="height" :viewBox="viewBox"
       class="w-full h-auto select-none" aria-hidden="true" ref="root">
    <rect :x="width / 2" :y="height / 2" width="0" height="0" fill="transparent" ref="systemZero"/>
    <g stroke-width="1" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path :d="xAxis" stroke="#FF0000"/>
      <path :d="zAxis" stroke="#4040FF"/>
      <g v-if="showGrid">
        <path :d="grid20" stroke="darkgray" stroke-dasharray="2 5" opacity=".5"/>
        <path :d="grid50" stroke="darkgray" stroke-dasharray="5 10"/>
        <g v-if="showGraduations">
          <path :d="graduationsX.map(i => i.path).join('')" stroke="#FF0000"/>
          <path :d="graduationsZ.map(i => i.path).join('')" stroke="#4040FF"/>
        </g>
      </g>
    </g>
    <circle :cx="width / 2" :cy="height / 2" r="2" fill="green"/>
    <text :x="width - 10" :y="height / 2 + 10" fill="#FF0000" class="font-serif">x</text>
    <text :x="width / 2 - 10" y="8" fill="#4040FF" class="font-serif">z</text>
    <text :x="width / 2 - 10" :y="height / 2 + 10" fill="white" class="font-serif" v-if="showZero || showGraduations">
      0
    </text>
    <text v-if="showGraduations" v-for="g in graduationsX" key="g.text" :id="graduationsId + '_x_' + g.text"
          :x="g.textX" :y="g.textY"
          fill="#FF0000" class="font-serif">{{ g.text }}
    </text>
    <text v-if="showGraduations" v-for="g in graduationsZ" key="g.text" :id="graduationsId + '_y_' + g.text"
          :x="g.textX" :y="g.textY"
          fill="#4040FF" class="font-serif">{{ g.text }}
    </text>
    <slot/>
  </svg>
</template>
