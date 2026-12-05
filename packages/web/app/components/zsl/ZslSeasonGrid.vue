<template>
	<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
		<ZslEventCard
			v-for="season in seasons"
			:key="season.id"
			:to="superLeagueSeasonPath(season.id)"
			:title="season.name"
			:image-url="season.coverRound.nodes[0]?.zslLevels.nodes[0]?.level?.levelItems.nodes[0]?.imageUrl"
			:start-date="String(season.startDate)"
			:end-date="String(season.endDate)"
			:count-label="roundsLabel(season.zslRounds.nodes.length)"
			:competitors-label="competitorsLabel(season.zslSeasonResults.totalCount)"
			:entity-id="season.id"
			:transition-scope="transitionScope"
			heading="h2"
			entity="zsl-season"
		/>
	</div>
</template>

<script setup lang="ts">
import { superLeagueSeasonPath } from '#imports'
import type { RoundCoverMedia } from '~/graphql/zslRoundCovers'

defineProps<{
	seasons: Array<{
		id: number
		name: string
		startDate: unknown
		endDate: unknown
		zslSeasonResults: { totalCount: number }
		zslRounds: { nodes: unknown[] }
		coverRound: { nodes: RoundCoverMedia[] }
	}>
	roundsLabel: (count: number) => string
	competitorsLabel: (count: number) => string
	transitionScope: string
}>()
</script>
