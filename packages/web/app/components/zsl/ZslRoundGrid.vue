<template>
	<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
		<ZslEventCard
			v-for="round in cards"
			:key="round.id"
			:to="link(round)"
			:title="round.name"
			:context="t('zsl.roundNumber', { round: round.round })"
			:image-url="round.cover?.imageUrl"
			:start-date="round.eventDate ? String(round.eventDate) : undefined"
			:count-label="
				round.cover
					? t('zsl.levelCount', { count: round.cover.levelCount }, round.cover.levelCount)
					: undefined
			"
			:competitors-label="
				round.cover
					? t('zsl.competitorCount', { count: round.cover.competitorCount })
					: undefined
			"
			:entity-id="`${seasonId}:${round.round}`"
			:transition-scope="transitionScope"
			heading="h3"
			entity="zsl-round"
		/>
	</div>
</template>

<script setup lang="ts">
const { t } = useAppI18n()

const props = defineProps<{
	covers?: Map<number, { imageUrl: string | null; competitorCount: number; levelCount: number }>
	rounds: Array<{ id: number; round: number; name: string; eventDate: unknown }>
	link: (round: { id: number; round: number }) => string
	seasonId: string | number
	transitionScope: string
}>()

const cards = computed(() =>
	props.rounds.map((round) => ({ ...round, cover: props.covers?.get(round.id) })),
)
</script>
