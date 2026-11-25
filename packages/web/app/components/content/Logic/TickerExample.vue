<script setup lang="ts">
import {ref} from 'vue'

const tick = ref<number>(0)
let interval: number | undefined

onMounted(() => {
  interval = window.setInterval(() => tick.value++, 1000)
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
      {{ tick }}
    </template>
  </UAlert>
</template>
