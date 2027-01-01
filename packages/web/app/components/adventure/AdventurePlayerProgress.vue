<script setup lang="ts">
import type { Zc_AdventureLeaderboardFragment } from '@zeepkist/graphql/generated'

import { formatAdventureTime } from '~/utils/adventureLeaderboard'
import { formatTime } from '~/utils/recordTime'

const props = defineProps<{ leaderboard: Zc_AdventureLeaderboardFragment; series?: string }>()
defineEmits<{ viewLevels: [] }>()
const { t } = useAppI18n()
const next = computed(() => props.leaderboard.playerEntry?.nextEntry)
const nextName = computed(() => next.value?.user?.steamName ?? next.value?.user?.steamId ?? '')
const missing = computed(
	() =>
		(props.leaderboard.totalLevels ?? 0) -
		(props.leaderboard.playerEntry?.completedLevels ?? 0),
)
</script>

<template>
	<div
		class="rounded-xl border border-border bg-card/70 p-4 sm:p-5"
		data-testid="adventure-progress"
	>
		<h3 class="mb-2 text-sm font-semibold">{{ t('adventure.leaderboard.yourProgress') }}</h3>
		<div class="flex flex-wrap items-end justify-between gap-3">
			<dl class="flex flex-wrap gap-x-6 gap-y-2 text-sm">
				<div>
					<dt class="text-muted-foreground">{{ t('adventure.leaderboard.rank') }}</dt>
					<dd class="mt-2 font-semibold tabular-nums text-foreground">
						{{
							leaderboard.playerEntry
								? `#${leaderboard.playerEntry.rank}`
								: t('adventure.leaderboard.unranked')
						}}
					</dd>
				</div>
				<div>
					<dt class="text-muted-foreground">
						{{ t('adventure.leaderboard.completed') }}
					</dt>
					<dd class="mt-2 font-semibold tabular-nums text-foreground">
						{{ leaderboard.playerEntry?.completedLevels ?? 0 }}/{{
							leaderboard.totalLevels
						}}
					</dd>
				</div>
				<div>
					<dt class="text-muted-foreground">
						{{
							leaderboard.playerEntry?.isComplete
								? t('adventure.leaderboard.totalTime')
								: t('adventure.leaderboard.partial')
						}}
					</dt>
					<dd class="mt-2 font-semibold tabular-nums text-foreground">
						{{ formatAdventureTime(leaderboard.playerEntry?.totalTimeMs) }}
					</dd>
				</div>
			</dl>
			<div class="flex flex-wrap items-center gap-2">
				<UButton
					v-if="leaderboard.playerEntry"
					color="neutral"
					variant="soft"
					@click="$emit('viewLevels')"
					>{{ t('adventure.leaderboard.viewYourLevels') }}</UButton
				>
				<AdventurePlaylistActions
					:series="series"
					:missing-count="missing"
					authenticated
					missing-only
				/>
			</div>
		</div>
		<div
			v-if="next"
			class="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3 text-sm text-muted-foreground"
		>
			<p
				v-if="leaderboard.playerEntry?.gapMs != null"
				class="min-w-0 max-w-full [overflow-wrap:anywhere]"
			>
				{{
					t('adventure.leaderboard.timeGap', {
						time: formatTime(Number(leaderboard.playerEntry.gapMs) / 1000, {
							deltaFrom: 0,
						}),
						rank: next.rank,
						player: nextName,
						count: leaderboard.playerEntry.completedLevels,
					})
				}}
			</p>
			<p
				v-else-if="
					(next.completedLevels ?? 0) > (leaderboard.playerEntry?.completedLevels ?? 0)
				"
				class="min-w-0 max-w-full [overflow-wrap:anywhere]"
			>
				{{
					t('adventure.leaderboard.completionGap', {
						count:
							(next.completedLevels ?? 0) -
							(leaderboard.playerEntry?.completedLevels ?? 0),
						rank: next.rank,
						player: nextName,
					})
				}}
			</p>
		</div>
	</div>
</template>
