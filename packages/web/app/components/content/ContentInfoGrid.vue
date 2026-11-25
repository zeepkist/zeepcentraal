<script setup lang="ts">
type Variant = 'normal' | 'small'

const props = withDefaults(defineProps<{
  variant?: Variant
}>(), {
  variant: 'normal',
})
const containerClasses: Record<Variant, string> = {
      normal: 'md:grid-cols-2',
      small: 'min-[29rem]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4',
    },
    containerClass = computed(() => containerClasses[props.variant] ?? '')
</script>

<template>
  <div class="not-prose my-6 grid gap-4" :class="containerClass">
    <slot/>
  </div>
</template>
