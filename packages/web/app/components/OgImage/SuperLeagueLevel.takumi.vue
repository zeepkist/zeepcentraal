<template>
	<OgFrame
		style="font-family: DINish, sans-serif"
		:eyebrow="`Super League · ${data.seasonName}`"
		:title="item?.name ?? 'Level'"
		:description="[roundLabel, item?.author?.steamName].filter(Boolean).join(' · ')"
		:image-url="item?.imageUrl ?? undefined"
	/>
</template>

<script setup lang="ts">
const props = defineProps<{ slug: string }>()
const data = await useOgSuperLeagueLevelData(props.slug)
const item = data.item
const roundLabel =
	data.roundNumber === null ? data.roundName : `Round ${data.roundNumber}: ${data.roundName}`
</script>
