<script setup lang="ts">
defineProps<{ imageUrl?: string | null; imageAlt?: string }>()
</script>

<template>
	<ShowcaseHeader :image-url="imageUrl" :image-alt="imageAlt">
		<template v-if="$slots.media" #media><slot name="media" /></template>
		<slot />
		<template v-if="$slots.facts" #facts><slot name="facts" /></template>
		<template v-if="$slots.actions" #actions><slot name="actions" /></template>
	</ShowcaseHeader>
</template>
