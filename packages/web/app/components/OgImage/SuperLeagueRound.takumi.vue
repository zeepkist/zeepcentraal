<template>
	<OgFrame
		style="font-family: DINish, sans-serif"
		:eyebrow="`Super League · ${data.seasonName}`"
		:title="
			data.roundNumber === null
				? data.roundName
				: `Round ${data.roundNumber}: ${data.roundName}`
		"
	/>
</template>

<script setup lang="ts">
const props = defineProps<{ slug: string }>()
const data = await useOgSuperLeagueRoundData(props.slug)
</script>
