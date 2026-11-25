<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref, useId} from 'vue'
import Graphic2dInteractive from '~/components/utils/Graphic2dInteractive.vue'
import IntegerInput from '~/components/utils/IntegerInput.vue'
import type { GraphicPointResult } from '~/utils/graphic2d'
import {
  buildGraphic,
  getOperator, 
  type OperatorDefinition,
  operandAScaled,
  operandBScaled,
  operators,
  outputScaled,
  singleOperand,
} from '~/utils/mathComputations'

const operandA = ref<number>(0),
    operandB = ref<number>(0),
    operator = ref<number>(1),
    operatorDefinition = computed<OperatorDefinition | undefined>(() => getOperator(operator.value)),
    output = computed<number>(() => operatorDefinition.value?.execute(operandA.value, operandB.value) ?? 0),
    inputAId = useId(),
    inputBId = useId(),
    operatorId = useId(),
    graphicContainer = ref<HTMLElement | undefined>(undefined),
    graphicSize = ref<number>(300),
    graphic = computed(() => {
      const width = graphicSize.value
      const height = Math.floor(width * .8)
      const graph = operatorDefinition.value?.graphic;
      const definition = graph ? graph(operandA.value, operandB.value) : undefined
      return definition ? buildGraphic(definition, width, height) : undefined
    }),
    currentPoint = computed<GraphicPointResult | undefined>(() => {
      const x = operandA.value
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
  operandA.value = point.value.x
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
      <p class="text-muted mb-3">This demo shows how the computations works. Operations with a <code>*</code> provides an interactive graphic.</p>
      <div class="flex flex-col gap-2">
        <div class="flex flex-row items-center">
          <label :for="inputAId"
                 class="block px-3 py-2 border-y border-s border-gray rounded-s-lg bg-primary/20">A
            <template v-if="operandAScaled.includes(operator)">÷10k</template>
          </label>
          <IntegerInput :id="inputAId" v-model="operandA" class="block px-3 py-2 border border-gray bg-black w-30"/>
          <label :for="inputBId" class="block px-3 py-2 border-y border-gray bg-primary/20"
                 :class="singleOperand.includes(operator) ? 'text-muted' : ''">B
            <template v-if="operandBScaled.includes(operator)">÷10k</template>
          </label>
          <IntegerInput :id="inputBId" v-model="operandB"
                 class="block px-3 py-2 border border-gray bg-black rounded-e-lg w-30 disabled:text-muted disabled:bg-gray"
                 :disabled="singleOperand.includes(operator)"/>
          <div class="ms-4">
            <p v-if="operatorDefinition && operatorDefinition.aMeaning">A: {{ operatorDefinition.aMeaning }}</p>
            <p v-if="operatorDefinition && operatorDefinition.bMeaning">B: {{ operatorDefinition.bMeaning }}</p>
          </div>
        </div>
        <div class="flex flex-row items-center">
          <label :for="operatorId" class="block px-3 py-2 border-y border-s border-gray rounded-s-lg bg-primary/20">Operation</label>
          <select :id="operatorId" v-model.number="operator"
                  class="block px-3 py-2.5 border border-gray rounded-e-lg bg-black h-[2.5625rem]">
            <option v-for="operator in operators" key="operator.index" :value="operator.index">{{ operator.label }}
              ({{ operator.symbol }}){{ operator.graphic ? ' *' : ''}}
            </option>
          </select>
        </div>
        <div class="flex flex-row items-center">
          <span class="block px-3 py-2 border-y border-s border-gray rounded-s-lg bg-primary/20">R<template
              v-if="outputScaled.includes(operator)">×10k</template></span>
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
