<script setup lang="ts">
import {ref, useId} from 'vue'
import IntegerInput from "~/components/utils/IntegerInput.vue";

const input = ref<number>(0),
    output = ref<number>(0),
    queue = ref<number[]>([]),
    delay = 10,
    inputId = useId()
let interval: number | undefined

function delayTick(): void {
  if (queue.value.length === delay) {
    output.value = queue.value.shift() ?? 0
  } else {
    output.value = 0
  }
  queue.value.push(input.value)
}

onMounted(() => {
  interval = window.setInterval(delayTick, 500)
})
onBeforeUnmount(() => {
  window.clearInterval(interval)
  interval = undefined
})
</script>

<template>
  <UAlert title="" color="primary" variant="subtle" class="not-prose border"
          :ui="{ description: 'text-sm leading-6 text-toned' }" tabindex="0">
    <template #description>
      <p>This delay is configured for {{ delay }} ticks. Demo tick duration is a half second.</p>
      <div class="flex flex-row">
        <div class="flex flex-row items-center">
          <label :for="inputId" class="block px-3 py-2 border-y border-s border-gray rounded-l-lg bg-primary/20">Input</label>
          <IntegerInput :id="inputId" v-model="input" class="block px-3 py-2 border border-gray bg-black w-25" />
          <span class="block px-3 py-2 border-y border-gray bg-primary/20" >Output</span>
          <span class="block px-3 py-2 border border-gray bg-primary/10 rounded-r-lg w-25">{{ output }}</span>
        </div>
      </div>
    </template>
  </UAlert>
</template>
