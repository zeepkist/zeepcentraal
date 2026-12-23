<script setup lang="ts">
import type { LevelWorldRecordDisplay } from '~/types/app'
import { formatTournamentTime } from '~/utils/tournament'

const props = defineProps<{
	record?: LevelWorldRecordDisplay | null
	transitionId: string
	labels: {
		worldRecord: string
		worldRecordSet: string
		noWorldRecordTitle: string
		noWorldRecordDescription: string
		unknownAuthor: string
	}
}>()
const transition = useSharedViewTransition()
const transitionStyle = computed(() =>
	props.record && transition.preview('level', props.transitionId)?.worldRecord
		? transition.targetStyle('level', props.transitionId, 'worldRecord')
		: undefined,
)
</script>

<template>
	<section
		class="rounded-xl border border-primary/30 bg-card p-4"
		:aria-label="labels.worldRecord"
		:style="transitionStyle"
		:data-shared-transition-target="record ? 'worldRecord' : undefined"
	>
		<div v-if="record" class="flex items-center gap-2">
			<MedalBadge :tier="record.medal" />
			<div class="min-w-0 flex-1">
				<h2 class="text-xs font-black text-primary">{{ labels.worldRecord }}</h2>
				<NuxtLink
					v-if="record.userSteamId"
					:to="`/user/${record.userSteamId}`"
					class="block truncate text-sm font-bold hover:text-primary"
					>{{ record.userName ?? record.userSteamId }}</NuxtLink
				>
				<p v-else class="truncate text-sm font-bold">
					{{ record.userName ?? labels.unknownAuthor }}
				</p>
				<p v-if="record.dateCreated" class="text-xs text-muted-foreground">
					{{ labels.worldRecordSet }} <NuxtTime :datetime="record.dateCreated" relative />
				</p>
				<div v-else class="h-4" aria-hidden="true" />
			</div>
			<NuxtLink
				v-if="record.recordId != null"
				:to="`/record/${record.recordId}`"
				class="shrink-0 text-2xl font-black tabular-nums hover:text-primary"
				>{{ formatTournamentTime(record.time) }}</NuxtLink
			>
			<span v-else class="shrink-0 text-2xl font-black tabular-nums">{{
				formatTournamentTime(record.time)
			}}</span>
		</div>
		<template v-else>
			<h2 class="font-bold">{{ labels.noWorldRecordTitle }}</h2>
			<p class="text-sm text-muted-foreground">{{ labels.noWorldRecordDescription }}</p>
		</template>
	</section>
</template>
