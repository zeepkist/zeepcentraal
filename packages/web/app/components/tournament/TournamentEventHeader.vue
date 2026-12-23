<script setup lang="ts">
import { useIntervalFn } from '@vueuse/core'

import type { TournamentFeature } from '~/types/tournament'
import { formatTournamentPeriod } from '~/utils/tournament'

const props = defineProps<{
	tournament: TournamentFeature
	title: string
	active: boolean
	totalCount: number
}>()
const { locale, t } = useAppI18n()
const transition = useSharedViewTransition()
const now = useState('tournament-countdown-clock', () => Date.now())
useIntervalFn(() => {
	now.value = Date.now()
}, 1000)
const remaining = computed(() => {
	const seconds = Math.max(0, (Date.parse(props.tournament.endAt) - now.value) / 1000)
	const [unit, duration] =
		seconds >= 86_400
			? (['day', 86_400] as const)
			: seconds >= 3600
				? (['hour', 3600] as const)
				: seconds >= 60
					? (['minute', 60] as const)
					: (['second', 1] as const)
	return new Intl.NumberFormat(locale.value, { style: 'unit', unit, unitDisplay: 'long' }).format(
		Math.floor(seconds / duration),
	)
})
const periodLabel = computed(() =>
	formatTournamentPeriod(props.tournament.type, props.tournament.slug, locale.value, (period) =>
		t('tournaments.weeklyPeriod', period),
	),
)
const number = computed(() => getNumberFormatter(locale.value))
const mediaStyle = computed(() =>
	transition.targetStyle(
		'tournament',
		`${props.tournament.type}:${props.tournament.slug}`,
		'media',
	),
)
</script>

<template>
	<TournamentShowcaseHeader>
		<template #media>
			<ShowcaseMedia
				:image-url="tournament.level.imageUrl"
				:image-alt="tournament.level.name"
				priority
				:style="mediaStyle"
				data-shared-transition-target="media"
			/>
		</template>
		<div class="mb-2 flex flex-wrap items-center gap-2 text-sm font-bold text-muted-foreground">
			<TournamentLiveBadge v-if="active" />
			<span>{{ periodLabel }}</span>
		</div>
		<ShowcaseTitle :title="tournament.level.name" fit />
		<p v-if="tournament.level.authorName" class="mt-2 text-sm text-muted-foreground">
			{{ t('tournaments.byAuthor', { author: tournament.level.authorName }) }}
		</p>
		<template #facts>
			<ShowcaseFact :label="t(active ? 'tournaments.timeRemaining' : 'tournaments.endedAt')">
				<div v-if="active">{{ remaining }}</div>
				<NuxtTime
					:datetime="tournament.endAt"
					day="numeric"
					month="short"
					hour="2-digit"
					minute="2-digit"
					hour-cycle="h23"
					:class="active ? 'text-xs font-medium text-muted-foreground' : ''"
				/>
			</ShowcaseFact>
			<ShowcaseFact :label="t('tournaments.competitors')">{{
				number.format(totalCount)
			}}</ShowcaseFact>
		</template>
		<template #actions>
			<div class="flex flex-wrap gap-2">
				<UButton :to="`/level/${tournament.level.xxHash}`">{{
					t('tournaments.openLevel')
				}}</UButton>
				<TournamentPlaylistActions
					:type="tournament.type"
					:slug="tournament.slug"
					:format-name="title"
				/>
				<slot name="actions" />
			</div>
		</template>
	</TournamentShowcaseHeader>
</template>
