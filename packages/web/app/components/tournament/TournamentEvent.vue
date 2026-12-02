<template>
	<DataState
		:pending="result.fetching.value && !tournament"
		:error="result.error.value?.message"
		:empty="!result.fetching.value && !tournament"
		:loading-label="t('common.loading')"
		:error-title="t('common.error')"
		:empty-title="t('tournaments.notFound')"
		class="space-y-6"
	>
		<template #pending>
			<SharedDetailPreview
				v-if="transitionPreview"
				entity="tournament"
				:entity-id="transitionId"
				:preview="transitionPreview"
			/>
			<div v-else class="space-y-3">
				<USkeleton v-for="index in 4" :key="index" class="h-24 rounded-xl" />
			</div>
		</template>
		<template v-if="tournament">
			<TournamentCountdown
				v-if="future"
				:title="title"
				:start-at="tournament.startAt"
				:back-to="tournamentPath(type)"
			/>
			<template v-else>
				<TournamentEventHeader :tournament="tournament" :title="title" :active="active" :total-count="totalCount">
					<template #actions><slot name="actions" /></template>
				</TournamentEventHeader>

				<TournamentPodium v-if="podium.length" :standings="podium" :supporters="supporters" />

				<UAccordion v-if="showHowToJoin" :items="[{ label: t('tournaments.howToJoin.title') }]" :ui="{ item: 'rounded-xl border border-border bg-card px-4' }">
					<template #content>
						<TournamentHowToJoin :type="type" :slug="tournament.slug" compact />
					</template>
				</UAccordion>

				<section class="space-y-4">
					<div class="flex flex-wrap items-end justify-between gap-4">
						<SectionHeader :title="t(active ? 'tournaments.leaderboard' : 'tournaments.finalStandings')" />
						<div v-if="active" class="flex items-center gap-2">
							<UBadge :color="liveEnabled ? 'success' : 'neutral'" variant="soft">
								{{ liveEnabled ? t('tournaments.liveUpdates') : t('tournaments.livePaused') }}
							</UBadge>
							<UButton
								color="neutral"
								variant="soft"
								:icon="sounds.enabled.value ? 'i-tabler-volume' : 'i-tabler-volume-off'"
								@click="sounds.setEnabled(!sounds.enabled.value)"
							>
								{{ sounds.enabled.value ? t('tournaments.soundOn') : t('tournaments.soundOff') }}
							</UButton>
						</div>
					</div>
					<DataState
						:pending="pagination.isInitialPending(result.fetching.value, standings.length)"
						:error="result.error.value?.message"
						:empty="standings.length === 0"
						:loading-label="t('common.loading')"
						:error-title="t('common.error')"
						:empty-title="t('tournaments.noResults')"
					>
						<TournamentLeaderboardTable :supporters="supporters"
							:standings="standings"
							:viewer-user-id="viewerId"
							:fastest-time="podium[0]?.time"
							:active="active"
							:transition-scope="`tournament-standings-${transitionId}`"
						/>
					</DataState>
					<CursorPagination
						:page="page"
						:can-go-previous="pagination.canGoPrevious(page)"
						:can-go-next="pagination.canGoNext(page)"
						:pending="result.fetching.value"
						v-bind="paginationLabels"
						@first="pagination.first()"
						@previous="pagination.previous(page)"
						@next="pagination.next(page)"
						@last="pagination.last()"
					/>
				</section>

				<TournamentGhostExplorer
					:viewer-ghost="viewerGhost"
					:standings="ghostStandings"
					:level-id="tournament.level.id"
					:missing-count="missingGhostCount"
				/>
			</template>
			<TournamentNavigation
				v-if="detailPage && navigationResult.data.value"
				:type="type"
				:navigation="navigation"
			/>
		</template>
	</DataState>
</template>

<script setup lang="ts">
import type { TrackTournamentType } from '~/types/tournament'
import {
	formatTournamentPeriod,
	shouldShowTournamentHowTo,
	tournamentPath,
} from '~/utils/tournament'

const props = defineProps<{
	type: TrackTournamentType
	slug: string
	title: string
	detailPage?: boolean
}>()
const { locale, t } = useAppI18n()
const transition = useSharedViewTransition()
const transitionId = computed(() => `${props.type}:${props.slug}`)
const transitionPreview = computed(() =>
	props.detailPage ? transition.preview('tournament', transitionId.value) : null,
)
const session = useSessionStore()
const viewerId = computed(() => session.user?.id)
const slug = computed(() => props.slug)
const {
	active,
	ghostStandings,
	hasViewerTime,
	viewerGhost,
	liveEnabled,
	missingGhostCount,
	navigation,
	navigationResult,
	page,
	pagination,
	podium,
	prefetch,
	result,
	standings,
	totalCount,
	tournament,
	updateFeed,
} = useTrackTournamentDetail(props.type, slug, viewerId, props.detailPage ?? false)




watchEffect(() => {
	if (!props.detailPage || result.fetching.value || result.data.value === undefined) return
	if (!tournament.value) {
		showError(createError({ statusCode: 404, statusMessage: t('tournaments.notFound') }))
	}
})

const future = computed(() =>
	Boolean(tournament.value && Date.parse(tournament.value.startAt) > Date.now()),
)
const periodLabel = computed(() =>
	tournament.value
		? formatTournamentPeriod(tournament.value.type, tournament.value.slug, locale.value, (period) =>
				t('tournaments.weeklyPeriod', period),
			)
		: '',
)
const showHowToJoin = computed(() =>
	shouldShowTournamentHowTo(active.value, viewerId.value !== undefined, hasViewerTime.value),
)
const sounds = useTournamentNotificationSounds(updateFeed, liveEnabled)
const paginationLabels = computed(() => ({
	label: t('common.pagination'),
	loadingLabel: t('common.loading'),
	firstLabel: t('common.first'),
	previousLabel: t('common.previous'),
	nextLabel: t('common.next'),
	lastLabel: t('common.last'),
}))

useSeoMeta({
	title: () =>
		tournament.value ? `${tournament.value.level.name} · ${props.title}` : props.title,
	description: () => t('tournaments.seoDescription', { title: props.title }),
	robots: () => (future.value ? 'noindex, nofollow' : 'index, follow'),
})

useDiscordComponentEmbed(() => props.detailPage && tournament.value ? {
	title: `${tournament.value.level.name} | ${props.title}`,
	description: `${periodLabel.value} | ${totalCount.value} competitors`,
	image: tournament.value.level.imageUrl,
	rows: result.error.value ? undefined : standings.value.filter((row) => !row.pinned).slice(0, 3).map(discordStandingRow),
	links: [
		{ label: 'Overall standings', url: tournamentPath(props.type, 'overall') },
		{ label: 'View level', url: `/level/${tournament.value.level.xxHash}` },
		{ label: 'Events', url: tournamentPath(props.type, 'archive') },
	],
} : undefined)
const { supporters } = useSupporterBadges()

await prefetch()
if (props.detailPage && !result.fetching.value && !tournament.value) {
	throw createError({ statusCode: 404, statusMessage: t('tournaments.notFound') })
}
</script>
