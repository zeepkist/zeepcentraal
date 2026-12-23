<script setup lang="ts">
import LoginPrompt from '~/components/auth/LoginPrompt.vue'
import BuildingGuidance from '~/components/super-league/BuildingGuidance.vue'
import ContestRules from '~/components/super-league/ContestRules.vue'
import ContestSkeleton from '~/components/super-league/ContestSkeleton.vue'
import SubmissionForm from '~/components/super-league/SubmissionForm.vue'
import SubmissionResult from '~/components/super-league/SubmissionResult.vue'
import ValidSubmissions from '~/components/super-league/ValidSubmissions.vue'
import { steamContestAnnouncementUrl, submissionRuleLimits } from '~/utils/superLeagueSubmission'

definePageMeta({ middleware: 'super-league-active-round' })

const { locale, t } = useAppI18n()
const numberFormat = computed(() => new Intl.NumberFormat(locale.value))
const route = useRoute()
const session = useSessionStore()
const { login } = useAccountActions()
const roundId = computed(() => {
	const id = Number(route.query.roundId)
	return Number.isInteger(id) && id > 0 ? id : undefined
})
const {
	contest,
	submission,
	loading,
	resolved,
	initial,
	saving,
	error,
	refresh,
	save,
	withdraw,
	overview,
	overviewError,
	refreshOverview,
} = useSuperLeagueSubmission(roundId)
const viewer = computed(() => ({
	steamId: session.user?.steamId ?? '',
	steamName: session.user?.steamName ?? session.user?.steamId ?? '',
}))
const announcement = computed(() => steamContestAnnouncementUrl(contest.value?.steamAnnouncementId))
useSeoMeta({
	title: () => `${overview.value?.contest?.name ?? 'Super League'} | Submit your level`,
	description: 'Submit community levels for Zeepkist Super League.',
})
useDiscordComponentEmbed(() => {
	const publicContest = overview.value?.contest
	const rules = steamContestAnnouncementUrl(publicContest?.steamAnnouncementId)
	return publicContest
		? {
				title: `${publicContest.name} | Submit your level`,
				description: `${publicContest.submissionsOpen ? 'Submissions open' : 'Submissions closed'}${publicContest.submissionEnd ? ` | Deadline ${publicContest.submissionEnd}` : ''}`,
				links: [
					{
						label: 'Round standings',
						url: superLeagueRoundPath(publicContest.seasonId, publicContest.round),
					},
					...(rules ? [{ label: 'Submission rules', url: rules }] : []),
				],
			}
		: undefined
})
const limits = computed(() => submissionRuleLimits(contest.value?.rules ?? {}))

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
	{ label: t('zsl.submitLevel') },
])

await initial
</script>

<template>
	<ZslPage :items="pageItems">
		<ZslShowcase
			title="Submit your level"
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
			:description="
				contest && !contest.submissionsOpen ? 'Submissions are closed.' : undefined
			"
			:image-url="overview?.submissions[0]?.level.imageUrl"
		>
			<template v-if="contest" #facts>
				<ShowcaseFact label="Completion time"
					>{{ limits.minTime }}–{{ limits.maxTime }} seconds</ShowcaseFact
				>
				<ShowcaseFact label="Block limit">{{
					numberFormat.format(limits.maxBlocks)
				}}</ShowcaseFact>
				<ShowcaseFact label="Checkpoints"
					>At least {{ limits.minCheckpoints }}</ShowcaseFact
				>
				<ShowcaseFact label="Builders">Up to 3</ShowcaseFact>
				<ShowcaseFact v-if="overview" label="Submissions">
					<span
						:title="
							t(
								'zsl.validSubmissions',
								{ count: numberFormat.format(overview.validCount) },
								overview.validCount,
							)
						"
					>
						{{ numberFormat.format(overview.validCount) }} /
						{{ numberFormat.format(overview.totalCount) }}
					</span>
				</ShowcaseFact>
				<ShowcaseFact
					v-if="contest.submissionsOpen && contest.submissionEnd"
					label="Submissions close"
				>
					<NuxtTime
						:datetime="contest.submissionEnd"
						date-style="medium"
						time-style="short"
					/>
				</ShowcaseFact>
			</template>
			<template #actions>
				<UButton
					v-if="announcement"
					:to="announcement"
					target="_blank"
					rel="noopener noreferrer"
					icon="i-tabler-brand-steam"
					class="whitespace-normal"
					>Full submission rules on Steam</UButton
				>
				<UButton to="/super-league" variant="soft" color="neutral"
					>Back to Super League</UButton
				>
			</template>
		</ZslShowcase>
		<ContestSkeleton v-if="loading" variant="submission" :label="t('common.loading')" />
		<template v-else-if="contest">
			<div class="grid items-start gap-6 xl:grid-cols-2">
				<div class="space-y-6">
					<LoginPrompt
						v-if="
							contest.submissionsOpen &&
							session.resolved &&
							!session.pending &&
							!session.user
						"
						title="Enter your level"
						description="Sign in to submit your level or manage a shared submission."
						@login="login"
					/>
					<SubmissionForm
						v-else-if="
							contest.submissionsOpen &&
							session.resolved &&
							!session.pending &&
							session.user
						"
						:contest="contest"
						:submission="submission"
						:viewer="viewer"
						:saving="saving"
						@submit="save"
						@withdraw="withdraw"
					/>
					<UAlert
						v-else-if="!contest.submissionsOpen"
						color="neutral"
						title="Submissions are closed for this round."
					/>
					<SubmissionResult v-if="session.user && submission" :submission="submission" />
					<BuildingGuidance />
				</div>
				<ContestRules :contest="contest" />
			</div>
		</template>
		<p v-else-if="resolved && !error && !overviewError">No submission contest available.</p>
		<UAlert
			v-if="error"
			color="error"
			:title="error"
			:actions="[{ label: 'Try again', onClick: () => refresh() }]"
		/>
		<ValidSubmissions
			v-if="contest"
			:contest="contest"
			:overview="overview"
			:error="overviewError"
			@refresh="refreshOverview"
		/>
		<UAlert
			v-else-if="overviewError"
			color="error"
			:title="overviewError"
			:actions="[{ label: 'Try again', onClick: () => refreshOverview() }]"
		/>
	</ZslPage>
</template>
