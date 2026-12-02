<script setup lang="ts">
import { useIntervalFn } from '@vueuse/core'
import type { TournamentFeature } from '~/types/tournament'
import { formatTournamentPeriod } from '~/utils/tournament'

const props = defineProps<{ tournament: TournamentFeature; title: string; active: boolean; totalCount: number }>()
const { locale, t } = useAppI18n()
const transition = useSharedViewTransition()
const now = useState('tournament-countdown-clock', () => Date.now())
useIntervalFn(() => { now.value = Date.now() }, 1000)
const remaining = computed(() => {
	const seconds = Math.max(0, (Date.parse(props.tournament.endAt) - now.value) / 1000)
	const [unit, duration] = seconds >= 86_400 ? ['day', 86_400] as const
		: seconds >= 3600 ? ['hour', 3600] as const
			: seconds >= 60 ? ['minute', 60] as const : ['second', 1] as const
	return new Intl.NumberFormat(locale.value, { style: 'unit', unit, unitDisplay: 'long' }).format(Math.floor(seconds / duration))
})
const periodLabel = computed(() =>
	formatTournamentPeriod(props.tournament.type, props.tournament.slug, locale.value, (period) => t('tournaments.weeklyPeriod', period)),
)
const number = computed(() => getNumberFormatter(locale.value))
const mediaStyle = computed(() => transition.targetStyle('tournament', `${props.tournament.type}:${props.tournament.slug}`, 'media'))
</script>

<template>
	<TournamentShowcaseHeader>
		<template #media>
			<div class="absolute inset-0" :style="mediaStyle" data-shared-transition-target="media">
				<NuxtImg v-if="tournament.level.imageUrl" :src="tournament.level.imageUrl" :alt="tournament.level.name" format="avif" width="1600" height="900" sizes="100vw lg:60vw" class="size-full object-cover" loading="eager" preload fetchpriority="high" />
				<div v-else class="grid size-full place-items-center" aria-hidden="true"><TablerIcon name="photo-off" class="size-12 text-muted-foreground" /></div>
			</div>
		</template>
		<div class="mb-2 flex flex-wrap items-center gap-2 text-sm font-bold text-muted-foreground">
			<UBadge v-if="active" color="success" variant="soft" size="sm">{{ t('tournaments.live') }}</UBadge>
			<span>{{ periodLabel }}</span>
		</div>
		<TournamentLevelName as="h1" :name="tournament.level.name" class="text-4xl leading-[0.98] tracking-tight sm:text-5xl xl:text-6xl" />
		<p v-if="tournament.level.authorName" class="mt-2 text-sm text-muted-foreground">{{ t('tournaments.byAuthor', { author: tournament.level.authorName }) }}</p>
		<template #facts>
			<div>
				<dt class="text-xs font-bold text-muted-foreground">{{ t(active ? 'tournaments.timeRemaining' : 'tournaments.endedAt') }}</dt>
				<dd class="mt-1 font-black tabular-nums">
					<div v-if="active">{{ remaining }}</div>
					<NuxtTime :datetime="tournament.endAt" day="numeric" month="short" hour="2-digit" minute="2-digit" hour-cycle="h23" :class="active ? 'text-xs font-medium text-muted-foreground' : ''" />
				</dd>
			</div>
			<div>
				<dt class="text-xs font-bold text-muted-foreground">{{ t('tournaments.competitors') }}</dt>
				<dd class="mt-1 font-black tabular-nums">{{ number.format(totalCount) }}</dd>
			</div>
		</template>
		<template #actions>
			<div class="flex flex-wrap gap-2">
				<UButton :to="`/level/${tournament.level.xxHash}`">{{ t('tournaments.openLevel') }}</UButton>
				<TournamentPlaylistActions :type="tournament.type" :slug="tournament.slug" :format-name="title" />
				<slot name="actions" />
			</div>
		</template>
	</TournamentShowcaseHeader>
</template>
