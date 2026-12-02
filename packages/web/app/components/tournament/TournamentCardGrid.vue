<script setup lang="ts">
import type { TournamentSummary } from '~/types/tournament'

defineProps<{ events: TournamentSummary[]; transitionScope: string; fromOverall?: boolean }>()
</script>

<template>
	<ul class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
		<li v-for="event in events" :key="event.id">
			<TournamentCard
				:tournament="event"
				:transition-scope="transitionScope"
				:from-overall="fromOverall"
			/>
		</li>
	</ul>
</template>
