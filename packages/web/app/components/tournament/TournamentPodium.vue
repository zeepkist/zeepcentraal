<script setup lang="ts">
import type { TournamentStanding } from '~/types/tournament'
import { MedalTier } from '~/utils/medals'
import type { SupporterMap } from '~/utils/supporters'
import { formatTournamentTime } from '~/utils/tournament'

defineProps<{ standings: TournamentStanding[]; supporters: SupporterMap }>()
const { locale, t } = useAppI18n()
const number = computed(() => getNumberFormatter(locale.value))
const podiumMedals: Partial<Record<number, MedalTier>> = {
	1: MedalTier.Gold,
	2: MedalTier.Silver,
	3: MedalTier.Bronze,
}
</script>

<template>
	<section class="space-y-3">
		<h2 class="text-xl font-black text-highlighted">{{ t('tournaments.podium') }}</h2>
		<div class="grid gap-2 sm:grid-cols-3 sm:gap-3">
			<NuxtLink
				v-for="entry in standings" :key="entry.userId" :to="`/record/${entry.recordId}`"
				class="flex min-w-0 items-center gap-3 rounded-xl border bg-card px-3.5 py-3 hover:border-primary"
				:class="entry.rank === 1 ? 'border-primary/60' : 'border-border'"
			>
				<span class="grid size-9 shrink-0 place-items-center">
					<MedalBadge v-if="podiumMedals[entry.rank] !== undefined" :tier="podiumMedals[entry.rank]" />
					<span v-else class="text-lg font-black text-muted-foreground tabular-nums">{{ entry.rank }}</span>
				</span>
				<div class="min-w-0 flex-1">
					<p class="truncate text-sm font-bold text-muted-foreground">
						{{ entry.steamName ?? entry.steamId ?? t('tournaments.unknownPlayer') }}
						<SupporterBadge :supporter="supporters[entry.userId]" />
					</p>
					<p class="text-2xl leading-none font-black tracking-tight text-highlighted tabular-nums">{{ formatTournamentTime(entry.time) }}</p>
				</div>
				<span class="text-right text-xs font-semibold text-muted-foreground tabular-nums">
					{{ t('tournaments.pointsValue', { points: number.format(entry.points) }) }}
				</span>
			</NuxtLink>
		</div>
	</section>
</template>
