<script setup lang="ts">
import {computed, ref, useId} from 'vue'
import IntegerInput from "~/components/utils/IntegerInput.vue";

const input = ref<number>(0),
    selector = ref<number>(0),
    output1 = computed(() => selector.value === 1 ? input.value : 0),
    output2 = computed(() => selector.value === 2 ? input.value : 0),
    output3 = computed(() => selector.value === 3 ? input.value : 0),
    output4 = computed(() => selector.value === 4 ? input.value : 0),
    inputId = useId(),
    selectorId = useId()
</script>

<template>
  <UAlert title="" color="primary" variant="subtle" class="not-prose border"
          :ui="{ description: 'text-sm leading-6 text-toned' }" tabindex="0">
    <template #description>
      <div class="flex flex-row gap-2">
        <div class="flex flex-row pt-12 items-center">
          <div class="flex flex-row">
            <label :for="inputId" class="block px-3 py-2 border-y border-s border-gray rounded-l-lg bg-primary/20 w-19">Input</label>
            <IntegerInput :id="inputId" v-model="input" class="block px-3 py-2 border border-gray rounded-r-lg bg-black w-25" />
          </div>
        </div>
        <div class="flex flex-col items-center">
          <div class="flex flex-row mb-2">
            <label :for="selectorId" class="block px-3 py-2 border-y border-s border-gray rounded-l-lg bg-primary/20 w-19">Selector</label>
            <IntegerInput :id="selectorId" v-model="selector" class="block px-3 py-2 border border-gray rounded-r-lg bg-black w-25" />
          </div>
          <div>
            <svg class="w-[214px]" viewBox="0 0 100 76" fill="none" xmlns="http://www.w3.org/2000/svg">
              <title>Demultiplexer symbol</title>
              <path d="M74 70V6L26 37z" fill="none" stroke="currentColor" stroke-width="8" stroke-linejoin="round" />
              <path d="M2 37h22zM76 9h22zm0 19h22zm0 19h22zm0 19h22zM50 2v16z" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round" />
            </svg>
          </div>
        </div>
        <div class="flex flex-col pt-12 items-center">
          <div class="flex flex-row">
            <span class="block px-3 py-2 border-y border-s border-gray rounded-tl-lg bg-primary/20 w-19" >Output 1</span>
            <span class="block px-3 py-2 border border-gray bg-primary/10 rounded-tr-lg w-25">{{ output1 }}</span>
          </div>
          <div class="flex flex-row">
            <span class="block px-3 py-2 border-s border-gray bg-primary/20 w-19" >Output 2</span>
            <span class="block px-3 py-2 border-x border-gray bg-primary/10 w-25">{{ output2 }}</span>
          </div>
          <div class="flex flex-row">
            <span class="block px-3 py-2 border-y border-s border-gray bg-primary/20 w-19" >Output 3</span>
            <span class="block px-3 py-2 border border-gray bg-primary/10 w-25">{{ output3 }}</span>
          </div>
          <div class="flex flex-row">
            <span class="block px-3 py-2 border-b border-s border-gray rounded-bl-lg bg-primary/20 w-19" >Output 4</span>
            <span class="block px-3 py-2 border-x border-b border-gray bg-primary/10 rounded-br-lg w-25">{{ output4 }}</span>
          </div>
        </div>
      </div>
    </template>
  </UAlert>
</template>
