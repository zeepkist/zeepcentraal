<script setup lang="ts">
import {computed, ref, useId} from 'vue'
import IntegerInput from '~/components/utils/IntegerInput.vue'

const invert = ref<boolean>(false),
    input = ref<number>(0),
    output = computed(() => (input.value > 0) !== invert.value ? 1 : 0),
    inputId = useId()
</script>

<template>
  <UAlert title="" color="primary" variant="subtle" class="not-prose border"
          :ui="{ description: 'text-sm leading-6 text-toned' }" tabindex="0">
    <template #description>
      <div class="flex flex-row gap-2 items-center">
        <div class="flex flex-row items-center">
          <label :for="inputId" class="block px-3 py-2 border-y border-s border-gray rounded-l-lg bg-primary/20">Input</label>
          <IntegerInput :id="inputId" v-model="input" class="block px-3 py-2 border border-gray bg-black w-25" />
          <span class="block px-3 py-2 border-y border-gray bg-primary/20" >Output</span>
          <span class="block px-3 py-2 border border-gray bg-primary/10 rounded-r-lg w-10">{{ output }}</span>
        </div>
        <label>
          <input type="checkbox" v-model="invert"/><span class="inline-block ps-1">Invert</span>
        </label>
      </div>
    </template>
  </UAlert>
</template>
