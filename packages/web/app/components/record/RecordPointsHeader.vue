<template>
	<UTooltip v-if="help" :text="help">
		<button
			type="button"
			class="cursor-help rounded-sm text-right font-medium underline decoration-dotted underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
		>
			{{ label }}
		</button>
	</UTooltip>
	<span v-else>{{ label }}</span>
</template>

<script setup lang="ts">
defineProps<{
	label: string
	help?: string
}>()
</script>
