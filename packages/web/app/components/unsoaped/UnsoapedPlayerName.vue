<script setup lang="ts">
const props = defineProps<{ name: string; to?: string }>()
const heading = useTemplateRef<HTMLElement>('heading')
useFitText(heading, () => props.name)
</script>

<template>
	<span ref="heading" class="block min-w-0 overflow-hidden whitespace-nowrap">
		<NuxtLink v-if="to" :to="to">{{ name }}</NuxtLink>
		<template v-else>{{ name }}</template>
	</span>
</template>
