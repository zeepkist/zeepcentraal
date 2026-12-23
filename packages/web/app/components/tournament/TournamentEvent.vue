<template>
	<DataState
		:pending="pending && !headerTournament"
		:error="result.error.value?.message"
		:empty="!result.fetching.value && !tournament"
		:loading-label="t('common.loading')"
		:error-title="t('common.error')"
		:empty-title="t('tournaments.notFound')"
		class="space-y-6"
	>
		<template #pending>
			<ShowcaseHeaderSkeleton context description :actions="2" />
		</template>
		<TournamentEventHeader
			v-if="headerTournament"
			:tournament="headerTournament"
			:title="title"
			:active="tournament ? active : isTrackTournamentActive(headerTournament)"
			:total-count="tournament ? totalCount : headerTournament.participantCount"
			:aria-busy="pending || undefined"
		>
			<template #actions><slot name="actions" /></template>
		</TournamentEventHeader>
		<template v-if="tournament">
			<TournamentCountdown
				v-if="future"
				:title="title"
				:start-at="tournament.startAt"
				:back-to="tournamentPath(type)"
			/>
			<template v-else>
				<TournamentPodium
					v-if="podium.length"
					:standings="podium"
					:supporters="supporters"
				/>

				<UAccordion
					v-if="showHowToJoin"
					:items="[{ label: t('tournaments.howToJoin.title') }]"
					:ui="{ item: 'rounded-xl border border-border bg-card px-4' }"
				>
					<template #content>
						<TournamentHowToJoin :type="type" :slug="tournament.slug" compact />
					</template>
				</UAccordion>

				<section class="space-y-4">
					<SectionHeader
						:title="
							t(active ? 'tournaments.leaderboard' : 'tournaments.finalStandings')
						"
						:single-row="active"
					>
						<div
							v-if="active"
							class="flex shrink-0 items-center gap-2 whitespace-nowrap"
						>
							<UBadge
								:color="liveEnabled ? 'success' : 'neutral'"
								variant="soft"
								size="sm"
							>
								{{
									liveEnabled
										? t('tournaments.liveUpdates')
										: t('tournaments.livePaused')
								}}
							</UBadge>
							<UButton
								color="neutral"
								variant="soft"
								size="sm"
								:icon="
									sounds.enabled.value ? 'i-tabler-volume' : 'i-tabler-volume-off'
								"
								@click="sounds.setEnabled(!sounds.enabled.value)"
							>
								{{
									sounds.enabled.value
										? t('tournaments.soundOn')
										: t('tournaments.soundOff')
								}}
							</UButton>
						</div>
					</SectionHeader>
					<DataState
						render-pending
						v-slot="{ pending: standingsPending }"
						:pending="
							pagination.isInitialPending(result.fetching.value, standings.length)
						"
						:error="result.error.value?.message"
						:empty="standings.length === 0"
						:loading-label="t('common.loading')"
						:error-title="t('common.error')"
						:empty-title="t('tournaments.noResults')"
					>
						<TournamentLeaderboardTable
							:pending="standingsPending"
							:supporters="supporters"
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
		<p v-else-if="pending" role="status" class="sr-only">{{ t('common.loading') }}</p>
	</DataState>
</template>

<script setup lang="ts">
import type { TrackTournamentType } from '~/types/tournament'
import {
	formatTournamentPeriod,
	isTrackTournamentActive,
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
const pending = computed(() => result.fetching.value && !tournament.value)
const headerTournament = computed(() => {
	if (tournament.value) return future.value ? null : tournament.value
	if (!pending.value || !props.detailPage || result.error.value) return null
	const preview = transition.preview('tournament', transitionId.value)?.tournament
	return preview && Date.parse(preview.startAt) <= Date.now() ? preview : null
})
const periodLabel = computed(() =>
	tournament.value
		? formatTournamentPeriod(
				tournament.value.type,
				tournament.value.slug,
				locale.value,
				(period) => t('tournaments.weeklyPeriod', period),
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

useDiscordComponentEmbed(() =>
	props.detailPage && tournament.value
		? {
				title: `${tournament.value.level.name} | ${props.title}`,
				description: `${periodLabel.value} | ${totalCount.value} competitors`,
				image: tournament.value.level.imageUrl,
				rows: result.error.value
					? undefined
					: standings.value
							.filter((row) => !row.pinned)
							.slice(0, 3)
							.map(discordStandingRow),
				links: [
					{ label: 'Overall standings', url: tournamentPath(props.type, 'overall') },
					{ label: 'View level', url: `/level/${tournament.value.level.xxHash}` },
					{ label: 'Events', url: tournamentPath(props.type, 'archive') },
				],
			}
		: undefined,
)
const { supporters } = useSupporterBadges()

await prefetch()
if (props.detailPage && !result.fetching.value && !tournament.value) {
	throw createError({ statusCode: 404, statusMessage: t('tournaments.notFound') })
}
</script>
