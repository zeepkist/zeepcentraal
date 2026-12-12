<template>
	<OgFrame
		style="font-family: DINish, sans-serif"
		eyebrow="Super League"
		:title="title"
	/>
</template>

<script setup lang="ts">
const props = defineProps<{ slug: string }>()
const title = await useOgSuperLeagueSeasonData(props.slug)
</script>
