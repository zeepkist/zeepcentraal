<template>
	<OgFrame
		style="font-family: DINish, sans-serif"
		:eyebrow="label"
		:title="item?.name ?? label"
		:description="[period, item?.author?.steamName].filter(Boolean).join(' · ')"
		:image-url="item?.imageUrl ?? undefined"
	/>
</template>

<script setup lang="ts">
import type { TrackTournamentType } from '~/types/tournament'

const props = defineProps<{ slug: string; type: TrackTournamentType }>()
const label =
	props.type === 0
		? 'Track of the Week'
		: props.type === 2
			? 'Track of the Day'
			: 'Track of the Month'
const event = await useOgTrackTournamentData(props.type, props.slug)
const item = event?.level?.publiclyVisible ? event.level.levelItems.nodes[0] : undefined
const period = event ? formatOgTournamentPeriod(props.type, event.slug) : undefined
</script>
