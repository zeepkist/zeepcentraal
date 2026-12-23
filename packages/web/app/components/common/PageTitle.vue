<script setup lang="ts">
withDefaults(defineProps<{ as?: 'h1' | 'p'; title: string }>(), { as: 'h1' })
</script>

<template>
	<component :is="as" class="mt-2 text-3xl font-bold text-foreground md:text-4xl">{{
		title
	}}</component>
</template>
