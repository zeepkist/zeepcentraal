<script setup lang="ts">
import type { TrackTournamentType } from '~/types/tournament'
import { nextTournamentBoundary, tournamentPath } from '~/utils/tournament'

const props = defineProps<{ type: TrackTournamentType; title: string }>()
const { t } = useAppI18n()
const { active, future, history, pagination, prefetch, result } = useTrackTournamentIndex(
	props.type,
)
const now = useState(`tournament-countdown-now:${props.type}`, () => new Date().toISOString())
const countdownStart = computed(
	() =>
		future.value?.startAt ??
		nextTournamentBoundary(props.type, new Date(now.value)).toISOString(),
)

useDiscordComponentEmbed(() => ({
	title: active.value ? `${active.value.level.name} | ${props.title}` : props.title,
	description: active.value
		? t('tournaments.participants', { count: active.value.participantCount })
		: t('tournaments.historyDescription'),
	image: active.value?.level.imageUrl ?? future.value?.level.imageUrl,
	rows: result.error.value ? undefined : active.value?.podium.slice(0, 3).map(discordStandingRow),
	links: [{ label: t('tournaments.overall.title'), url: tournamentPath(props.type, 'overall') }],
}))
useSeoMeta({
	title: () => props.title,
	description: () => t('tournaments.seoDescription', { title: props.title }),
	robots: 'index, follow',
})
await prefetch()

const featuredSlug = computed(() => {
	const featured = active.value ?? future.value
	if (featured) return featured.slug
	if (!pagination.isFirstPage.value || result.error.value)
		return tournamentPath(props.type).slice(1)
	return history.value[0]?.slug ?? 'no-event'
})
defineOgImage('TrackTournament.takumi', { slug: featuredSlug, type: props.type })
</script>

<template>
	<ShowcasePage>
		<TournamentFormatNavigation :type="type" :title="title" />
		<DataState
			:pending="result.fetching.value && !active"
			:error="result.error.value?.message"
			:loading-label="t('common.loading')"
			:error-title="t('common.error')"
			:empty-title="t('tournaments.notFound')"
		>
			<template #pending
				><ShowcaseHeaderSkeleton context description :actions="2"
			/></template>
			<TournamentEvent v-if="active" :type="type" :slug="active.slug" :title="title" />
			<div v-else class="space-y-4">
				<TournamentCountdown :title="title" :start-at="countdownStart" />
				<div class="flex flex-wrap gap-2">
					<UButton :to="tournamentPath(type, 'archive')">{{
						t('tournaments.history')
					}}</UButton>
					<TournamentPlaylistActions
						v-if="history.length"
						:type="type"
						:format-name="title"
					/>
				</div>
			</div>
		</DataState>
	</ShowcasePage>
</template>
