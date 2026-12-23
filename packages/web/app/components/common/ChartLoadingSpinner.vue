<script setup lang="ts">
defineProps<{ label: string }>()
</script>

<template>
	<div
		class="absolute inset-0 grid place-items-center text-primary"
		role="status"
		:aria-label="label"
	>
		<TablerIcon name="loader-2" class="size-7 motion-safe:animate-spin" />
		<span class="sr-only">{{ label }}</span>
	</div>
</template>
