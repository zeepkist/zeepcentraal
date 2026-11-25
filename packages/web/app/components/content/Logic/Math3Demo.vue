<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref, useId} from 'vue'
import Graphic2dInteractive from '~/components/utils/Graphic2dInteractive.vue'
import IntegerInput from '~/components/utils/IntegerInput.vue'
import type { GraphicPointResult } from '~/utils/graphic2d'
import {
  buildGraphic,
  getOperator3,
  type Operator3Definition,
  operators3,
} from '~/utils/mathComputations'

const operandA = ref<number>(0),
    operandB = ref<number>(0),
    operandC = ref<number>(0),
    operator = ref<number>(1),
    operatorDefinition = computed<Operator3Definition | undefined>(() => getOperator3(operator.value)),
    output = computed<number>(() => operatorDefinition.value?.execute(operandA.value, operandB.value, operandC.value) ?? 0),
    inputAId = useId(),
    inputBId = useId(),
    inputCId = useId(),
    operatorId = useId(),
    graphicContainer = ref<HTMLElement | undefined>(undefined),
    graphicSize = ref<number>(300),
    graphic = computed(() => {
      const width = graphicSize.value
      const height = Math.floor(width * .8)
      const graph = operatorDefinition.value?.graphic;
      const definition = graph ? graph(operandA.value, operandB.value, operandC.value) : undefined
      return definition ? buildGraphic(definition, width, height) : undefined
    }),
    currentPoint = computed<GraphicPointResult | undefined>(() => {
      const x = operandC.value
      return graphic.value?.point(x) ?? undefined
    }),
    numberFormat = ref<Intl.NumberFormat | undefined>(undefined)

function handleResize() {
  if (graphicContainer.value) {
    const rect = graphicContainer.value.getBoundingClientRect()
    graphicSize.value = Math.floor(rect.width)
  }
}

function format(n: number): string {
  return numberFormat.value?.format(n) ?? ''
}

function selectPoint(point: GraphicPointResult) {
  operandC.value = point.value.x
}

onMounted(() => {
  numberFormat.value = new Intl.NumberFormat(navigator.languages ?? navigator.language ?? 'en-US')
  window.addEventListener('resize', handleResize)
  handleResize()
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
})
</script>

<template>
  <UAlert title="" color="primary" variant="subtle" class="not-prose border"
          :ui="{ description: 'text-sm leading-6 text-toned' }" tabindex="0">
    <template #description>
      <p class="text-muted mb-3">This demo shows how the computations works. All operations provide an interactive graphic.</p>
      <div class="flex flex-col gap-2">
        <div class="flex flex-col xl:flex-row items-start xl:items-center">
          <div class="flex flex-row items-center">
            <label :for="inputAId"
                   class="block px-3 py-2 border-y border-s border-gray rounded-s-lg bg-primary/20">A
            </label>
            <IntegerInput :id="inputAId" v-model="operandA" class="block px-3 py-2 border border-gray bg-black w-30"/>
            <label :for="inputBId" class="block px-3 py-2 border-y border-gray bg-primary/20">B
            </label>
            <IntegerInput :id="inputBId" v-model="operandB" class="block px-3 py-2 border border-gray bg-black w-30"/>
            <label :for="inputCId" class="block px-3 py-2 border-y border-gray bg-primary/20">C ÷10k
            </label>
            <IntegerInput :id="inputCId" v-model="operandC" class="block px-3 py-2 border border-gray bg-black rounded-e-lg w-30"/>
          </div>
          <div class="flex flex-row gap-5 xl:block">
            <p v-if="operatorDefinition && operatorDefinition.aMeaning">A: {{ operatorDefinition.aMeaning }}</p>
            <p v-if="operatorDefinition && operatorDefinition.bMeaning">B: {{ operatorDefinition.bMeaning }}</p>
            <p v-if="operatorDefinition && operatorDefinition.cMeaning">C: {{ operatorDefinition.cMeaning }}</p>
          </div>
        </div>
        <div class="flex flex-row items-center">
          <label :for="operatorId" class="block px-3 py-2 border-y border-s border-gray rounded-s-lg bg-primary/20">Operation</label>
          <select :id="operatorId" v-model.number="operator"
                  class="block px-3 py-2.5 border border-gray rounded-e-lg bg-black h-[2.5625rem]">
            <option v-for="operator in operators3" key="operator.index" :value="operator.index">{{ operator.label }}
              ({{ operator.symbol }})
            </option>
          </select>
        </div>
        <div class="flex flex-row items-center">
          <span class="block px-3 py-2 border-y border-s border-gray rounded-s-lg bg-primary/20">R</span>
          <span class="block px-3 py-2 border border-gray bg-primary/10 rounded-e-lg w-30">{{ output }}</span>
        </div>
      </div>
      <div ref="graphicContainer">
        <p>Hover the graphic to read a specific point. Click to set A for the current point.</p>
        <Graphic2dInteractive v-if="graphic" :graphic="graphic" :current-point="currentPoint"
                              :format="format" @select="selectPoint"/>
      </div>
    </template>
  </UAlert>
</template>
