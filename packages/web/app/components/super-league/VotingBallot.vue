<script setup lang="ts">
import LoginPrompt from '~/components/auth/LoginPrompt.vue'
import type { LevelSummary } from '~/types/app'
import { voteCandidateLevel } from '~/utils/superLeagueVote'

import ContestSkeleton from './ContestSkeleton.vue'

const { t } = useAppI18n()

const config = useRuntimeConfig()
const session = useSessionStore()
const { login } = useAccountActions()
const route = useRoute()
const requestedRound = computed(() => {
	const id = Number(route.query.roundId)
	return Number.isInteger(id) && id > 0 ? id : undefined
})
const { snapshot, pending, resolved, error, refresh, initial } = useSuperLeagueVote(requestedRound)
const previewOverview = useSuperLeagueSubmissionOverview(requestedRound)
const publicOverview = computed(() => {
	const overview = previewOverview.data.value
	if (requestedRound.value !== undefined && overview?.contest?.roundId !== requestedRound.value)
		return null
	return overview
})
const contest = computed(() => publicOverview.value?.contest)
const voteCover = computed(() =>
	publicOverview.value?.submissions.reduce<LevelSummary | null>(
		(best, { level }) =>
			!best || (level.points ?? -Infinity) > (best.points ?? -Infinity) ? level : best,
		null,
	),
)
const { data: contests } = useSuperLeagueContests()
const contestOptions = computed(() =>
	[...(contests.value ?? [])]
		.filter((entry) => entry.openTypes.length || entry.roundId === contest.value?.roundId)
		.sort((a, b) => b.seasonId - a.seasonId || b.round - a.round)
		.map((entry) => ({
			label: t('zsl.voting.tournament', {
				season: entry.seasonId,
				round: entry.round,
				name: entry.name,
			}),
			to: `/super-league/vote?roundId=${entry.roundId}`,
			'aria-current':
				entry.roundId === contest.value?.roundId ? ('page' as const) : undefined,
		})),
)
const voteEnd = computed(() => contest.value?.cosmeticVoteEnd ?? contest.value?.zslVoteEnd)
const pageItems = computed(() => [
	{ label: t('zsl.seasons'), to: '/super-league' },
	...(contest.value
		? [
				{
					label: t('zsl.seasonNumber', { season: contest.value.seasonId }),
					to: superLeagueSeasonPath(contest.value.seasonId),
				},
				{
					label: t('zsl.roundNumber', { round: contest.value.round }),
					to: superLeagueRoundPath(contest.value.seasonId, contest.value.round),
				},
			]
		: []),
	{ label: t('zsl.voting.vote') },
])
useSeoMeta({
	title: () => `${publicOverview.value?.contest?.name ?? 'Super League'} | Vote`,
	description: 'Vote for community levels in Zeepkist Super League.',
})
useDiscordComponentEmbed(() => {
	const contest = publicOverview.value?.contest
	return contest
		? {
				title: `${contest.name} | Vote`,
				description: `${contest.openTypes.length ? 'Voting open' : 'Voting closed'}${contest.zslVoteEnd ? ` | ZSL deadline ${contest.zslVoteEnd}` : ''}`,
				links: [
					{
						label: 'Round standings',
						url: superLeagueRoundPath(contest.seasonId, contest.round),
					},
					{
						label: 'Submit level',
						url: `/super-league/submit-level?roundId=${contest.roundId}`,
					},
				],
			}
		: undefined
})
const voteType = shallowRef(1)
const selected = ref<number[]>([])
const token = shallowRef<string | null>(null)
const challengeKey = shallowRef(0)
const saving = shallowRef(false)
const saved = shallowRef(false)
const saveError = shallowRef<string | null>(null)
const names = ['Zeepkist Super League', 'Decoration', 'Layout']
const maxPicks = computed(() => (voteType.value === 1 ? 14 : 3))
const voteDeadline = computed(() =>
	voteType.value === 1 ? snapshot.value?.zslVoteEnd : snapshot.value?.cosmeticVoteEnd,
)
const openTypes = computed(() => snapshot.value?.openTypes ?? [])
const pendingTypes = computed(() =>
	openTypes.value.filter((type) => !snapshot.value?.votes[type - 1]?.length),
)
const savedTypes = computed(
	() => snapshot.value?.votes.flatMap((votes, index) => (votes.length ? [index + 1] : [])) ?? [],
)
const activeTab = computed({
	get: () => String(voteType.value),
	set: (value: string) => {
		voteType.value = Number(value)
	},
})
const tabItems = computed(() =>
	openTypes.value.map((type) => ({
		label: names[type - 1],
		value: String(type),
		slot: 'ballot' as const,
		badge: snapshot.value?.votes[type - 1]?.length ? 'Saved' : undefined,
	})),
)
const tabsRoot = useTemplateRef<HTMLElement>('tabsRoot')
const tabsUi = useScrollableTabs(tabsRoot, activeTab, tabItems)
const cards = computed<LevelSummary[]>(() =>
	(snapshot.value?.candidates ?? []).map(voteCandidateLevel),
)
const ownLevels = computed(
	() =>
		new Set(
			(snapshot.value?.candidates ?? [])
				.filter((candidate) => candidate.selfAuthored)
				.map((candidate) => candidate.levelId),
		),
)

watch(
	snapshot,
	(value) => {
		if (!value) {
			selected.value = []
			token.value = null
			saved.value = false
			saveError.value = null
			return
		}
		if (!value.openTypes.includes(voteType.value)) voteType.value = value.openTypes[0] ?? 1
		selected.value = [...(value.votes[voteType.value - 1] ?? [])]
	},
	{ immediate: true },
)
watch(voteType, (type) => {
	selected.value = [...(snapshot.value?.votes[type - 1] ?? [])]
	token.value = null
	challengeKey.value++
	saved.value = false
})

function toggle(id: number) {
	const next = [...selected.value]
	const index = next.indexOf(id)
	if (index >= 0) next.splice(index, 1)
	else if (next.length < maxPicks.value && !ownLevels.value.has(id)) next.push(id)
	selected.value = next
	saved.value = false
}

async function submit() {
	if (!snapshot.value || !token.value || saving.value || selected.value.length === 0) return
	const owner = session.user?.id
	const round = requestedRound.value
	const current = () => owner === session.user?.id && round === requestedRound.value
	saving.value = true
	saveError.value = null
	try {
		await $fetch(new URL('/super-league/vote', String(config.public.backendUrl)).toString(), {
			method: 'POST',
			credentials: 'include',
			body: {
				roundId: snapshot.value.roundId,
				voteType: voteType.value,
				levelIds: selected.value,
				turnstileToken: token.value,
			},
		})
		if (!current()) return
		await refresh()
		if (current()) saved.value = true
	} catch (cause) {
		if (current())
			saveError.value = cause instanceof Error ? cause.message : 'Vote could not be saved'
	} finally {
		saving.value = false
		token.value = null
		challengeKey.value++
	}
}

await Promise.all([initial, import.meta.server ? previewOverview.initial : undefined])
</script>

<template>
	<ZslPage :items="pageItems">
		<ZslShowcase
			title="Vote for contest levels"
			fact-columns="responsive"
			:context="
				contest
					? t('zsl.voting.tournament', {
							season: contest.seasonId,
							round: contest.round,
							name: contest.name,
						})
					: undefined
			"
			:image-url="voteCover?.imageUrl"
		>
			<template v-if="contest && publicOverview" #facts>
				<ShowcaseFact label="Valid submissions">{{
					publicOverview.validCount
				}}</ShowcaseFact>
				<ShowcaseFact label="Voting">{{
					contest.openTypes.length ? 'Open' : 'Closed'
				}}</ShowcaseFact>
				<ShowcaseFact
					v-if="voteEnd"
					:label="contest.openTypes.length ? 'Voting closes' : 'Voting closed'"
				>
					<NuxtTime :datetime="voteEnd" date-style="medium" time-style="short" />
				</ShowcaseFact>
			</template>
			<template v-if="contest" #actions>
				<UDropdownMenu
					v-if="contestOptions.length > 1"
					:items="contestOptions"
					:ui="{ content: 'max-w-[calc(100vw-2rem)]', itemLabel: 'whitespace-normal' }"
				>
					<UButton
						color="neutral"
						variant="outline"
						trailing-icon="i-tabler-chevron-down"
						aria-label="Choose contest"
						>{{ contest.name }}</UButton
					>
				</UDropdownMenu>
				<UButton
					:to="superLeagueVotesPath(contest.seasonId, contest.round)"
					variant="soft"
					color="neutral"
					icon="i-tabler-chart-bar"
					>{{ t('zsl.voting.resultsTitle') }}</UButton
				>
				<UButton
					:to="superLeagueRoundPath(contest.seasonId, contest.round)"
					variant="soft"
					color="neutral"
					>{{ t('zsl.voting.backToRound') }}</UButton
				>
			</template>
		</ZslShowcase>
		<BallotPlaylist
			:overview="publicOverview"
			:round-id="requestedRound ?? snapshot?.roundId"
			:pending="previewOverview.pending.value"
			:error="!!previewOverview.error.value"
		/>
		<LoginPrompt
			v-if="session.resolved && !session.pending && !session.user"
			:title="t('auth.loginPrompt.voteTitle')"
			:description="t('auth.loginPrompt.voteDescription')"
			@login="login"
		/>
		<BallotSubmissions
			v-if="!session.user"
			:overview="publicOverview"
			:pending="previewOverview.pending.value"
			:error="previewOverview.error.value?.message ?? null"
			@refresh="previewOverview.refresh()"
		/>
		<ContestSkeleton v-else-if="pending" variant="ballot" :label="t('common.loading')" />
		<UAlert
			v-else-if="error && !snapshot"
			color="error"
			:title="error"
			:actions="[{ label: 'Try again', onClick: () => refresh() }]"
		/>
		<p v-else-if="resolved && !snapshot">No current contest voting period.</p>
		<template v-else-if="snapshot">
			<div v-if="pendingTypes.length" class="rounded-xl border border-border bg-card/60 p-4">
				<p class="font-medium text-highlighted">You can still vote in these categories:</p>
				<ul class="mt-3 flex flex-wrap gap-2">
					<li v-for="type in pendingTypes" :key="type">
						<UBadge color="primary" variant="soft">{{ names[type - 1] }}</UBadge>
					</li>
				</ul>
			</div>
			<p v-if="savedTypes.length" class="text-sm text-muted-foreground">
				Saved votes: {{ savedTypes.map((type) => names[type - 1]).join(', ') }}.
			</p>
			<div v-if="openTypes.length" ref="tabsRoot" class="min-w-0 max-w-full">
				<SectionNavigation v-slot="{ listClass, itemClass }" label="Vote category">
					<UTabs
						v-model="activeTab"
						:items="tabItems"
						aria-label="Vote category"
						color="primary"
						variant="link"
						class="min-w-0 w-full max-w-full gap-0"
						:ui="{
							...tabsUi,
							list: [tabsUi.list, listClass, 'm-0 border-0 p-0'].join(' '),
							trigger: [
								tabsUi.trigger,
								itemClass,
								'min-h-0 rounded-none data-[state=active]:border-primary data-[state=active]:text-highlighted',
							].join(' '),
							indicator: 'hidden',
							content: 'pt-6 outline-none',
						}"
					>
						<template #ballot>
							<div class="space-y-6">
								<BallotGuidance :vote-type="voteType" />
								<div
									class="flex flex-wrap items-center justify-between gap-2 text-sm"
								>
									<p class="font-medium text-highlighted" aria-live="polite">
										{{ selected.length }} of {{ maxPicks }} levels selected
									</p>
									<p
										v-if="voteDeadline"
										class="flex items-center gap-2 text-muted-foreground"
									>
										<TablerIcon
											name="clock"
											class="size-4 shrink-0 text-primary"
										/>
										<span
											>Voting closes
											<NuxtTime
												:datetime="voteDeadline"
												relative
												numeric="always"
											/>.</span
										>
									</p>
								</div>
								<BallotCards
									:levels="cards"
									:selected="selected"
									:own-levels="ownLevels"
									:max-picks="maxPicks"
									@toggle="toggle"
								/>
								<VoteTurnstile :key="challengeKey" @token="token = $event" />
								<UButton
									:loading="saving"
									:disabled="!token || !selected.length || saving"
									@click="submit"
									>Submit vote</UButton
								>
								<p v-if="saved" role="status">Vote saved.</p>
								<p v-if="saveError" role="alert" class="text-error">
									{{ saveError }}
								</p>
							</div>
						</template>
					</UTabs>
				</SectionNavigation>
			</div>
			<p v-else-if="snapshot.votingPending">
				Ballots are being prepared. Check back shortly.
			</p>
			<p v-else>Voting has closed. Your saved ballots remain above.</p>
		</template>
		<UAlert
			v-if="error && snapshot"
			color="error"
			:title="error"
			:actions="[{ label: 'Try again', onClick: () => refresh() }]"
		/>
	</ZslPage>
</template>
