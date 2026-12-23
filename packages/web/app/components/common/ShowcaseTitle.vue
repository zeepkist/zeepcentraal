<script setup lang="ts">
const props = defineProps<{ title: string; fit?: boolean }>()
const heading = useTemplateRef<HTMLElement>('heading')
if (props.fit) useFitText(heading, () => props.title)
</script>

<template>
	<h1
		ref="heading"
		class="text-4xl font-black leading-[0.98] tracking-tight text-highlighted sm:text-5xl xl:text-6xl"
		:class="fit ? 'min-w-0 overflow-hidden whitespace-nowrap' : 'wrap-anywhere'"
	>
		{{ title }}<slot />
	</h1>
</template>
