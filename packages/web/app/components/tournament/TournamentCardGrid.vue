<script setup lang="ts">
import type { TournamentSummary } from '~/types/tournament'

defineProps<{
	events: TournamentSummary[]
	transitionScope: string
	fromOverall?: boolean
	pending?: boolean
}>()
</script>

<template>
	<ul class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
		<li
			v-for="index in pending ? 6 : 0"
			:key="`pending-${index}`"
			aria-hidden="true"
			class="overflow-hidden rounded-2xl border border-border bg-card/60"
		>
			<USkeleton class="aspect-[2.15] w-full rounded-none" />
			<div class="space-y-1 p-4">
				<USkeleton class="h-4 w-20" />
				<USkeleton class="h-5 w-3/4" />
				<USkeleton class="h-5 w-28" />
			</div>
			<div class="flex justify-between gap-3 border-t border-border px-4 py-3">
				<div class="space-y-1">
					<USkeleton class="h-4 w-12" /><USkeleton class="h-4 w-20" />
				</div>
				<div class="space-y-1">
					<USkeleton class="h-4 w-12" /><USkeleton class="ml-auto h-4 w-8" />
				</div>
			</div>
		</li>
		<li v-for="event in events" :key="event.id">
			<TournamentCard
				:tournament="event"
				:transition-scope="transitionScope"
				:from-overall="fromOverall"
			/>
		</li>
	</ul>
</template>
