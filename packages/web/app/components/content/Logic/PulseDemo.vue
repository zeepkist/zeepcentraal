<script setup lang="ts">
import {ref, useId} from 'vue'
import IntegerInput from "~/components/utils/IntegerInput.vue";

const input = ref<number>(0),
    previous = ref<number>(0),
    outputRise = ref<number>(0),
    outputFall = ref<number>(0),
    outputAnyrise = ref<number>(0),
    outputAnyfall = ref<number>(0),
    outputIncrement = ref<number>(0),
    outputDecrement = ref<number>(0),
    inputId = useId()
let interval: number | undefined

function tick() {
  const pre = previous.value,
      cur = input.value
  previous.value = input.value
  outputRise.value = pre === 0 && cur === 1 ? 1 : 0
  outputFall.value = pre === 1 && cur === 0 ? 1 : 0
  outputAnyrise.value = (cur - pre) >= 1 ? 1 : 0
  outputAnyfall.value = (cur - pre) <= -1 ? 1 : 0
  outputIncrement.value = (cur - pre) === 1 ? 1 : 0
  outputDecrement.value = (cur - pre) === -1 ? 1 : 0
}

onMounted(() => {
  interval = window.setInterval(tick, 500)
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
      <p>Results are refreshed each half a second.</p>
      <table class="w-full border-separate border-spacing-0 rounded-md">
        <thead class="bg-muted">
        <tr class="[&:first-child>th:first-child]:rounded-ss-md [&:first-child>th:last-child]:rounded-se-md [&:last-child>td:first-child]:rounded-es-md [&:last-child>td:last-child]:rounded-ee-md">
          <th scope="col" class="py-3 px-4 font-semibold text-sm border-e border-b first:border-s border-t border-muted text-start">
            <label :for="inputId">Input</label>
          </th>
          <th scope="col" class="py-3 px-4 font-semibold text-sm border-e border-b first:border-s border-t border-muted text-start">Rise</th>
          <th scope="col" class="py-3 px-4 font-semibold text-sm border-e border-b first:border-s border-t border-muted text-start">Fall</th>
          <th scope="col" class="py-3 px-4 font-semibold text-sm border-e border-b first:border-s border-t border-muted text-start">Anyrise</th>
          <th scope="col" class="py-3 px-4 font-semibold text-sm border-e border-b first:border-s border-t border-muted text-start">Anyfall</th>
          <th scope="col" class="py-3 px-4 font-semibold text-sm border-e border-b first:border-s border-t border-muted text-start">Increment</th>
          <th scope="col" class="py-3 px-4 font-semibold text-sm border-e border-b first:border-s border-t border-muted text-start">Decrement</th>
        </tr>
        </thead>
        <tbody>
        <tr class="[&:first-child>th:first-child]:rounded-ss-md [&:first-child>th:last-child]:rounded-se-md [&:last-child>td:first-child]:rounded-es-md [&:last-child>td:last-child]:rounded-ee-md">
          <td class="py-1 px-1 text-sm align-top border-e border-b first:border-s border-muted [&_code]:text-xs/5 [&_p]:my-0 [&_p]:leading-6 [&_ul]:my-0 [&_ol]:my-0 [&_ul]:ps-4.5 [&_ol]:ps-4.5 [&_li]:leading-6 [&_li]:my-0.5 text-start">
            <IntegerInput :id="inputId" v-model="input" class="block px-3 py-2 border border-gray bg-black w-25 rounded-lg" />
          </td>
          <td class="py-3 px-4 text-sm align-top border-e border-b first:border-s border-muted [&_code]:text-xs/5 [&_p]:my-0 [&_p]:leading-6 [&_ul]:my-0 [&_ol]:my-0 [&_ul]:ps-4.5 [&_ol]:ps-4.5 [&_li]:leading-6 [&_li]:my-0.5 text-end">{{ outputRise }}</td>
          <td class="py-3 px-4 text-sm align-top border-e border-b first:border-s border-muted [&_code]:text-xs/5 [&_p]:my-0 [&_p]:leading-6 [&_ul]:my-0 [&_ol]:my-0 [&_ul]:ps-4.5 [&_ol]:ps-4.5 [&_li]:leading-6 [&_li]:my-0.5 text-end">{{ outputFall }}</td>
          <td class="py-3 px-4 text-sm align-top border-e border-b first:border-s border-muted [&_code]:text-xs/5 [&_p]:my-0 [&_p]:leading-6 [&_ul]:my-0 [&_ol]:my-0 [&_ul]:ps-4.5 [&_ol]:ps-4.5 [&_li]:leading-6 [&_li]:my-0.5 text-end">{{ outputAnyrise }}</td>
          <td class="py-3 px-4 text-sm align-top border-e border-b first:border-s border-muted [&_code]:text-xs/5 [&_p]:my-0 [&_p]:leading-6 [&_ul]:my-0 [&_ol]:my-0 [&_ul]:ps-4.5 [&_ol]:ps-4.5 [&_li]:leading-6 [&_li]:my-0.5 text-end">{{ outputAnyfall }}</td>
          <td class="py-3 px-4 text-sm align-top border-e border-b first:border-s border-muted [&_code]:text-xs/5 [&_p]:my-0 [&_p]:leading-6 [&_ul]:my-0 [&_ol]:my-0 [&_ul]:ps-4.5 [&_ol]:ps-4.5 [&_li]:leading-6 [&_li]:my-0.5 text-end">{{ outputIncrement }}</td>
          <td class="py-3 px-4 text-sm align-top border-e border-b first:border-s border-muted [&_code]:text-xs/5 [&_p]:my-0 [&_p]:leading-6 [&_ul]:my-0 [&_ol]:my-0 [&_ul]:ps-4.5 [&_ol]:ps-4.5 [&_li]:leading-6 [&_li]:my-0.5 text-end">{{ outputDecrement }}</td>
        </tr>
        </tbody>
      </table>
    </template>
  </UAlert>
</template>
