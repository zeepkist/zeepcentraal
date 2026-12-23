<template>
	<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
		<div
			v-for="index in pending ? 4 : 0"
			:key="index"
			class="overflow-hidden rounded-xl border border-border bg-card"
			aria-hidden="true"
		>
			<USkeleton class="h-20 rounded-none sm:h-24" />
			<div class="space-y-1 p-3">
				<USkeleton class="h-6 w-28" />
				<USkeleton class="h-4 w-40 max-w-full" />
				<div class="mt-2 flex gap-3 border-t border-border pt-2">
					<USkeleton class="h-4 w-14" /><USkeleton class="h-4 w-20" />
				</div>
			</div>
		</div>
		<ZslEventCard
			v-for="season in seasons"
			:key="season.id"
			:to="superLeagueSeasonPath(season.id)"
			:title="season.name"
			:image-url="
				season.coverRound.nodes[0]?.zslLevels.nodes[0]?.level?.levelItems.nodes[0]?.imageUrl
			"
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
	pending?: boolean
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
