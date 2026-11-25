<script setup lang="ts">
import {ref} from 'vue'

const date = ref<{ Y: string, M: string, D: string, h: string, m: string, s: string }>({
      Y: '0',
      M: '0',
      D: '0',
      h: '0',
      m: '0',
      s: '0'
    }),
    useUtc = ref<boolean>(false)
let interval: number | undefined

onMounted(() => {
  const numberFormat = Intl.NumberFormat(navigator.languages ?? navigator.language ?? 'en-US', {
    minimumIntegerDigits: 2,
    useGrouping: false
  })

  function updateDateTime() {
    const now = new Date()
    const utc = useUtc.value;
    date.value = {
      Y: numberFormat.format(utc ? now.getUTCFullYear() : now.getFullYear()),
      M: numberFormat.format((utc ? now.getUTCMonth() : now.getMonth()) + 1),
      D: numberFormat.format(utc ? now.getUTCDate() : now.getDate()),
      h: numberFormat.format(utc ? now.getUTCHours() : now.getHours()),
      m: numberFormat.format(utc ? now.getUTCMinutes() : now.getMinutes()),
      s: numberFormat.format(utc ? now.getUTCSeconds() : now.getSeconds()),
    }
  }
  interval = window.setInterval(updateDateTime, 1000)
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
      <div class="flex flex-row items-center">
        <span>{{ date.Y }}</span>
        <span class="ng-gray-800">/</span>
        <span>{{ date.M }}</span>
        <span class="ng-gray-800">/</span>
        <span>{{ date.D }}</span>
        <span class="ng-gray-800">&nbsp;</span>
        <span>{{ date.h }}</span>
        <span class="ng-gray-800">:</span>
        <span>{{ date.m }}</span>
        <span class="ng-gray-800">:</span>
        <span>{{ date.s }}</span>
      </div>
      <label>
        <input type="checkbox" v-model="useUtc"/><span class="inline-block ps-1">UTC Time</span>
      </label>
    </template>
  </UAlert>
</template>
