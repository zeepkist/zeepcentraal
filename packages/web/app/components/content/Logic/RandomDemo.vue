<script setup lang="ts">
import {ref, useId, watch} from 'vue'
import IntegerInput from '~/components/utils/IntegerInput.vue'

const trigger = ref<number>(0),
    max = ref<number>(100),
    generated = ref<number>(0),
    maxId = useId(),
    triggerId = useId()

watch(() => trigger.value, (current, prev) => {
  if (current === 1 && prev === 0) {
    const limit = max.value + 1;
    const min = Math.min(0, limit)
    generated.value = Math.floor(Math.random() * Math.abs(limit) + min)
  }
})
</script>

<template>
  <UAlert title="" color="primary" variant="subtle" class="not-prose border"
          :ui="{ description: 'text-sm leading-6 text-toned' }" tabindex="0">
    <template #description>
      <p>Minimum value is set to 0. It can be configured in the block properties originally.</p>
      <div class="flex flex-row">
        <div class="flex flex-row items-center">
          <label :for="triggerId" class="block px-3 py-2 border-y border-s border-gray rounded-l-lg bg-primary/20">Trigger</label>
          <IntegerInput :id="triggerId" v-model="trigger" class="block px-3 py-2 border border-gray bg-black w-25" />
          <label :for="maxId" class="block px-3 py-2 border-y border-gray bg-primary/20">Max</label>
          <IntegerInput :id="maxId" v-model="max" class="block px-3 py-2 border border-gray bg-black w-25" />
          <span class="block px-3 py-2 border-y border-gray bg-primary/20" >Result</span>
          <span class="block px-3 py-2 border border-gray bg-primary/10 rounded-r-lg w-25">{{ generated }}</span>
        </div>
      </div>
    </template>
  </UAlert>
</template>
