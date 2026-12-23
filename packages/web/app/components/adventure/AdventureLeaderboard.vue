<script setup lang="ts">
import { formatAdventureTime, pinAdventureViewer } from '~/utils/adventureLeaderboard'
import { MedalTier } from '~/utils/medals'

const props = defineProps<{ series?: string }>()
const { t, locale } = useAppI18n()
const adventure = useAdventureContext()
const number = computed(() => getNumberFormatter(locale.value))
const session = useSessionStore()
const viewerId = computed(() => session.user?.id)
const { scope, entries, page, pagination, result, live, prefetch } = useAdventureLeaderboard(
	computed(() => props.series),
	viewerId,
)
const { supporters } = useSupporterBadges()
const standings = computed(() => pinAdventureViewer(entries.value, scope.value?.playerEntry))
const scopeKey = computed(() => `${props.series ?? 'all'}:${viewerId.value ?? 0}`)
const lastScope = shallowRef<{ key: string; value: NonNullable<typeof scope.value> }>()
if (import.meta.client) {
	watch(
		scope,
		(value) => {
			if (value) lastScope.value = { key: scopeKey.value, value }
		},
		{ immediate: true, flush: 'sync' },
	)
}
const headerScope = computed(
	() =>
		scope.value ??
		(lastScope.value?.key === scopeKey.value ? lastScope.value.value : undefined),
)
const podium = computed(
	() =>
		headerScope.value?.podium?.nodes ??
		(pagination.isFirstPage.value ? entries.value.slice(0, 3) : []),
)
const podiumMedals = [MedalTier.Gold, MedalTier.Silver, MedalTier.Bronze]
const selected = computed(() => adventure.selectedSeries.value)
const title = computed(() =>
	selected.value
		? t('adventure.series', { series: selected.value.key })
		: t('adventure.leaderboard.globalTitle'),
)
const cover = computed(
	() =>
		adventure.covers.value.get(selected.value?.slug ?? 'a') ??
		adventure.levels.value[0]?.imageUrl,
)
const expandedUserIds = shallowReactive(new Set<number>())
watch([() => props.series, pagination.variables], () => expandedUserIds.clear())
function toggle(userId: number) {
	if (!expandedUserIds.delete(userId)) expandedUserIds.add(userId)
}
async function viewYourLevels() {
	if (viewerId.value == null) return
	expandedUserIds.add(viewerId.value)
	await nextTick()
	document
		.getElementById(`adventure-player-${viewerId.value}-levels`)
		?.scrollIntoView({ block: 'nearest' })
}
const paginationLabels = computed(() => ({
	label: t('common.pagination'),
	loadingLabel: t('common.loading'),
	firstLabel: t('common.first'),
	previousLabel: t('common.previous'),
	nextLabel: t('common.next'),
	lastLabel: t('common.last'),
}))
useDiscordComponentEmbed(() => ({
	title: props.series ? `Adventure | ${props.series}` : 'Adventure leaderboard',
	description: scope.value
		? `${scope.value.totalPlayers} players | ${scope.value.totalLevels} levels`
		: undefined,
	rows: result.error.value ? undefined : podium.value.map(discordStandingRow),
	links: [{ label: 'Global standings', url: '/adventure' }],
}))
await prefetch()
</script>

<template>
	<div class="space-y-6">
		<ShowcaseHeader :image-url="cover" :fact-columns="series ? 2 : 'responsive'">
			<ShowcaseTitle :title="title" />
			<p class="mt-2 text-sm text-muted-foreground">
				{{
					series
						? t('adventure.leaderboard.seriesDescription', { series: title })
						: t('adventure.leaderboard.globalDescription')
				}}
			</p>
			<template v-if="headerScope" #facts>
				<ShowcaseFact :label="t('adventure.leaderboard.officialLevels')">{{
					number.format(headerScope.totalLevels ?? 0)
				}}</ShowcaseFact>
				<ShowcaseFact :label="t('adventure.leaderboard.players')">{{
					number.format(headerScope.totalPlayers ?? 0)
				}}</ShowcaseFact>
				<ShowcaseFact v-if="!series" :label="t('adventure.leaderboard.officialSeries')">{{
					number.format(adventure.tabs.value.length)
				}}</ShowcaseFact>
			</template>
			<template #actions><AdventurePlaylistActions :series="series" /></template>
		</ShowcaseHeader>
		<div class="space-y-2 sm:space-y-3">
			<StandingsPodium v-if="podium.length" :title="t('tournaments.podium')">
				<NuxtLink
					v-for="(entry, index) in podium"
					:key="entry.userId"
					:to="entry.user?.steamId ? `/user/${entry.user.steamId}` : undefined"
					class="flex min-w-0 items-center gap-3 rounded-xl border bg-card px-3.5 py-3 hover:border-primary"
					:class="index === 0 ? 'border-primary/60' : 'border-border'"
				>
					<MedalBadge :tier="podiumMedals[index]" />
					<span class="min-w-0 flex-1"
						><span class="block truncate text-sm font-bold text-muted-foreground"
							>{{
								entry.user?.steamName ??
								entry.user?.steamId ??
								t('tournaments.unknownPlayer')
							}}
							<SupporterBadge :supporter="supporters[entry.userId]" /></span
						><strong class="text-xl tabular-nums">{{
							formatAdventureTime(entry.totalTimeMs)
						}}</strong></span
					>
					<span class="shrink-0 text-xs text-muted-foreground tabular-nums"
						>{{ entry.completedLevels }}/{{ entry.totalLevels }}</span
					>
				</NuxtLink>
			</StandingsPodium>
			<AdventurePlayerProgress
				v-if="viewerId && headerScope"
				:leaderboard="headerScope"
				:series="series"
				@view-levels="viewYourLevels"
			/>
		</div>
		<DetailColumns>
			<template #sidebar><AdventureCourseIndex :series="series" /></template>
			<section class="min-w-0 space-y-4" :aria-label="t('adventure.leaderboard.title')">
				<div class="flex items-center justify-between gap-3">
					<h2 class="text-2xl font-bold">{{ t('adventure.leaderboard.title') }}</h2>
					<p class="text-right text-xs text-muted-foreground sm:text-sm">
						{{ t('adventure.leaderboard.rules') }}
					</p>
				</div>
				<DataState
					v-slot="{ pending }"
					render-pending
					:pending="pagination.isInitialPending(result.fetching.value, standings.length)"
					:error="result.error.value?.message"
					:empty="standings.length === 0"
					:loading-label="t('common.loading')"
					:error-title="t('common.error')"
					:empty-title="t('adventure.leaderboard.empty')"
				>
					<AdventureLeaderboardTable
						:pending="pending"
						:entries="standings"
						:viewer-id="viewerId"
						:supporters="supporters"
						:series="series"
						:expanded-user-ids="expandedUserIds"
						@toggle="toggle"
					/>
				</DataState>
				<UAlert
					v-if="live.error.value"
					color="warning"
					variant="soft"
					:title="t('adventure.leaderboard.liveError')"
				/>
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
		</DetailColumns>
	</div>
</template>
