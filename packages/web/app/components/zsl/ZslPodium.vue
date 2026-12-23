<script setup lang="ts">
import { NuxtLink } from '#components'
import type { ZslStanding } from '~/types/app'
import { MedalTier } from '~/utils/medals'
import type { SupporterMap } from '~/utils/supporters'
import { formatTournamentTime } from '~/utils/tournament'

defineProps<{ standings: ZslStanding[]; supporters: SupporterMap }>()
const { t, locale } = useAppI18n()
const number = computed(() => getNumberFormatter(locale.value))
const medals = [MedalTier.Gold, MedalTier.Silver, MedalTier.Bronze]
</script>

<template>
	<StandingsPodium v-if="standings.length" :title="t('tournaments.podium')">
		<component
			:is="entry.steamId ? NuxtLink : 'div'"
			v-for="entry in standings"
			:key="entry.userId"
			:to="entry.steamId ? `/user/${entry.steamId}` : undefined"
			class="flex min-w-0 items-center gap-3 rounded-xl border bg-card px-3.5 py-3"
			:class="[
				entry.position === 1 ? 'border-primary/60' : 'border-border',
				entry.steamId && 'hover:border-primary',
			]"
		>
			<span class="grid size-9 shrink-0 place-items-center">
				<MedalBadge :tier="medals[entry.position - 1]" />
			</span>
			<div class="min-w-0 flex-1">
				<p class="truncate text-sm font-bold text-muted-foreground">
					{{ entry.steamName ?? entry.steamId ?? t('zsl.unknown') }}
					<SupporterBadge :supporter="supporters[entry.userId]" />
				</p>
				<p
					class="text-2xl leading-none font-black tracking-tight text-highlighted tabular-nums"
				>
					{{
						entry.time === undefined
							? t('tournaments.pointsValue', { points: number.format(entry.points) })
							: formatTournamentTime(entry.time)
					}}
				</p>
			</div>
			<span
				v-if="entry.time !== undefined || entry.levelsPlayed !== undefined"
				class="text-right text-xs font-semibold text-muted-foreground tabular-nums"
			>
				{{
					entry.time !== undefined
						? t('tournaments.pointsValue', { points: number.format(entry.points) })
						: `${t('zsl.levelsPlayed')}: ${number.format(entry.levelsPlayed ?? 0)}`
				}}
			</span>
		</component>
	</StandingsPodium>
</template>
