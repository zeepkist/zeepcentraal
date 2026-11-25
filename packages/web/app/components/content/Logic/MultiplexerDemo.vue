<script setup lang="ts">
import {computed, ref, useId} from 'vue'
import IntegerInput from "~/components/utils/IntegerInput.vue";

const input1 = ref<number>(0),
    input2 = ref<number>(0),
    input3 = ref<number>(0),
    input4 = ref<number>(0),
    selector = ref<number>(0),
    output = computed(() => {
      const values = [input1.value, input2.value, input3.value, input4.value]
      const selected = selector.value - 1
      return (selected >= 0 && selected < values.length) ? values[selected] : 0
    }),
    input1Id = useId(),
    input2Id = useId(),
    input3Id = useId(),
    input4Id = useId(),
    selectorId = useId()
</script>

<template>
  <UAlert title="" color="primary" variant="subtle" class="not-prose border"
          :ui="{ description: 'text-sm leading-6 text-toned' }" tabindex="0">
    <template #description>
      <div class="flex flex-row gap-2">
        <div class="flex flex-col pt-12">
          <div class="flex flex-row items-center">
            <label :for="input1Id" class="block px-3 py-2 border-y border-s border-gray rounded-tl-lg bg-primary/20 w-19">Input 1</label>
            <IntegerInput :id="input1Id" v-model="input1" class="block px-3 py-2 border border-gray rounded-tr-lg bg-black w-25" />
          </div>
          <div class="flex flex-row items-center">
            <label :for="input2Id" class="block px-3 py-2 border-s border-gray bg-primary/20 w-19">Input 2</label>
            <IntegerInput :id="input2Id" v-model="input2" class="block px-3 py-2 border-x border-gray bg-black w-25" />
          </div>
          <div class="flex flex-row items-center">
            <label :for="input3Id" class="block px-3 py-2 border-y border-s border-gray bg-primary/20 w-19">Input 3</label>
            <IntegerInput :id="input3Id" v-model="input3" class="block px-3 py-2 border border-gray bg-black w-25" />
          </div>
          <div class="flex flex-row items-center">
            <label :for="input4Id" class="block px-3 py-2 border-s border-b border-gray rounded-bl-lg bg-primary/20 w-19">Input 4</label>
            <IntegerInput :id="input4Id" v-model="input4" class="block px-3 py-2 border-b border-x border-gray rounded-br-lg bg-black w-25" />
          </div>
        </div>
        <div class="flex flex-col items-center">
          <div class="flex flex-row items-center mb-2">
            <label :for="selectorId" class="block px-3 py-2 border-y border-s border-gray rounded-l-lg bg-primary/20 w-19">Selector</label>
            <IntegerInput :id="selectorId" v-model="selector" class="block px-3 py-2 border border-gray rounded-r-lg bg-black w-25" />
          </div>
          <div>
            <svg class="w-[214px]" viewBox="0 0 100 76" fill="none" xmlns="http://www.w3.org/2000/svg">
              <title>Multiplexer symbol</title>
              <path d="M26 70V6L74 37z" fill="none" stroke="currentColor" stroke-width="8" stroke-linejoin="round" />
              <path d="M76 37h22zM2 9h22zm0 19h22zm0 19h22zm0 19h22zM50 2v16z" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round" />
            </svg>
          </div>
        </div>
        <div class="flex flex-row pt-12 items-center">
          <div class="flex flex-row">
            <span class="block px-3 py-2 border-y border-s border-gray rounded-l-lg bg-primary/20 w-19" >Output</span>
            <span class="block px-3 py-2 border border-gray bg-primary/10 rounded-r-lg w-25">{{ output }}</span>
          </div>
        </div>
      </div>
    </template>
  </UAlert>
</template>
