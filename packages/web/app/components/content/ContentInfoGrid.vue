<script setup lang="ts">
type Variant = 'normal' | 'small'

const props = withDefaults(
	defineProps<{
		variant?: Variant
	}>(),
	{
		variant: 'normal',
	},
)
const containerClasses: Record<Variant, string> = {
		normal: '@min-xl/info-grid:grid-cols-2',
		small: '@min-md/info-grid:grid-cols-2 @min-2xl/info-grid:grid-cols-3',
	},
	containerClass = computed(() => containerClasses[props.variant] ?? '')
</script>

<template>
	<div class="@container/info-grid not-prose my-6">
		<div class="grid gap-4" :class="containerClass">
			<slot />
		</div>
	</div>
</template>
