<template>
	<NuxtLink
		:to="targetRoute"
		class="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card/60 transition motion-hover motion-feedback hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 motion-safe:hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
		@click.capture="beginTransition"
	>
		<div
			class="aspect-[2.15] w-full overflow-hidden bg-muted"
			:style="transition.sourceStyle(transitionScope, 'tournament', transitionId, 'media')"
			data-shared-transition-source="media"
		>
			<NuxtImg
				v-if="tournament.level.imageUrl"
				:src="tournament.level.imageUrl"
				:alt="tournament.level.name"
				format="avif"
				width="1600"
				height="900"
				sizes="100vw sm:50vw xl:33vw"
				class="size-full object-cover"
				loading="lazy"
			/>
			<div v-else class="grid size-full place-items-center">
				<TablerIcon name="photo-off" class="size-10 text-muted-foreground" />
			</div>
		</div>
		<div class="min-w-0 flex-1 p-4">
			<p class="text-xs font-bold text-muted-foreground">{{ periodLabel }}</p>
			<TournamentLevelName as="h3" :name="tournament.level.name" class="mt-0.5 text-lg leading-tight group-hover:text-primary" />
			<p v-if="tournament.level.authorName" class="mt-0.5 truncate text-sm text-muted-foreground">{{ t('tournaments.byAuthor', { author: tournament.level.authorName }) }}</p>
		</div>
		<dl class="flex justify-between gap-3 border-t border-border px-4 py-3 text-sm">
			<div class="min-w-0">
				<dt class="text-xs text-muted-foreground">{{ t('tournaments.winner') }}</dt>
				<dd class="wrap-anywhere font-bold">{{ winner?.steamName ?? winner?.steamId ?? t('common.unavailable') }}</dd>
			</div>
			<div class="shrink-0 text-right">
				<dt class="text-xs text-muted-foreground">{{ t('tournaments.entries') }}</dt>
				<dd class="font-bold tabular-nums">{{ number.format(tournament.participantCount) }}</dd>
			</div>
		</dl>
	</NuxtLink>
</template>

<script setup lang="ts">
import type { TournamentSummary } from '~/types/tournament'
import { formatTournamentPeriod, tournamentPath } from '~/utils/tournament'

const props = defineProps<{
	tournament: TournamentSummary
	to?: string
	fromOverall?: boolean
	transitionScope: string
}>()
const { locale, t } = useAppI18n()
const number = computed(() => getNumberFormatter(locale.value))
const transition = useSharedViewTransition()
const winner = computed(() => props.tournament.podium[0])
const transitionId = computed(() => `${props.tournament.type}:${props.tournament.slug}`)
const targetRoute = computed(
	() => props.to ?? tournamentPath(props.tournament.type, props.tournament.slug) + (props.fromOverall ? '?from=overall' : ''),
)
const periodLabel = computed(() =>
	formatTournamentPeriod(props.tournament.type, props.tournament.slug, locale.value, (period) =>
		t('tournaments.weeklyPeriod', period),
	),
)

function beginTransition(event: MouseEvent) {
	transition.begin({
		event,
		entity: 'tournament',
		entityId: transitionId.value,
		scope: props.transitionScope,
		targetRoute: targetRoute.value,
		preview: {
			title: props.tournament.level.name,
			subtitle: props.tournament.level.authorName ?? undefined,
			mediaUrl: props.tournament.level.imageUrl ?? null,
			mediaAlt: props.tournament.level.name,
		},
	})
}
</script>
