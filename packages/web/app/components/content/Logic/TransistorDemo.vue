<script setup lang="ts">
import {computed, ref, useId} from 'vue'
import IntegerInput from '~/components/utils/IntegerInput.vue'

const input = ref<number>(0),
    trigger = ref<number>(0),
    output = computed(() => {
      const value = input.value
      return trigger.value !== 0 ? value : 0
    }),
    inputId = useId(),
    triggerId = useId()
</script>

<template>
  <UAlert title="" color="primary" variant="subtle" class="not-prose border"
          :ui="{ description: 'text-sm leading-6 text-toned' }" tabindex="0">
    <template #description>
      <div class="flex flex-row">
        <div class="flex flex-row items-center">
          <label :for="inputId" class="block px-3 py-2 border-y border-s border-gray rounded-tl-lg bg-primary/20">Source</label>
          <IntegerInput :id="inputId" v-model="input" class="block px-3 py-2 border border-gray bg-black w-25" />
          <span class="block px-3 py-2 border-y border-gray bg-primary/20" >Drain</span>
          <span class="block px-3 py-2 border border-gray bg-primary/10 rounded-r-lg w-25">{{ output }}</span>
        </div>
      </div>
      <div class="flex flex-row">
        <label :for="triggerId" class="block px-3 py-2 border-b border-s border-gray rounded-bl-lg bg-primary/20">Gate</label>
        <IntegerInput :id="triggerId" v-model="trigger" class="block px-3 py-2 border-b border-x border-gray bg-black w-25 rounded-br-lg" />
      </div>
    </template>
  </UAlert>
</template>
