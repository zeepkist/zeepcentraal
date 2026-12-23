<script setup lang="ts">
const props = defineProps<{ name: string }>()
const heading = useTemplateRef<HTMLElement>('heading')

useFitText(heading, () => props.name)
</script>

<template>
	<h3 ref="heading" class="min-w-0 overflow-hidden font-black whitespace-nowrap text-highlighted">
		{{ name }}
	</h3>
</template>
