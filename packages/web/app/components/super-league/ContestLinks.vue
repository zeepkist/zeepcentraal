<script setup lang="ts">
const props = defineProps<{
	roundIds?: number[]
	seasonId?: number
	currentRoundId?: number
	section?: boolean
	showRoundResults?: boolean
}>()
const { data } = useSuperLeagueContests()
const contests = computed(() =>
	(data.value ?? []).filter((c) => !props.roundIds || props.roundIds.includes(c.roundId)),
)
const submissions = computed(() => contests.value.filter((c) => c.submissionsOpen))
const votes = computed(() => contests.value.filter((c) => c.openTypes.length))
const results = computed(() => contests.value.filter((c) => c.resultTypes?.length))
const round = computed(() => contests.value.find((c) => c.roundId === props.currentRoundId))
const { t } = useAppI18n()
</script>
<template>
	<div
		v-if="submissions.length || votes.length || results.length || (showRoundResults && round)"
		:class="{ 'space-y-3': section }"
	>
		<SectionHeader v-if="section" :title="t('zsl.contests')" />
		<div
			class="flex flex-wrap gap-2"
			:class="{ 'rounded-xl border border-border bg-card p-4': section }"
		>
			<UButton
				v-for="contest in submissions"
				:key="`submit-${contest.roundId}`"
				:to="`/super-league/submit-level?roundId=${contest.roundId}`"
				icon="i-tabler-upload"
				size="lg"
				>Submit level<span v-if="submissions.length > 1">
					— {{ contest.name }}</span
				></UButton
			>
			<UButton
				v-for="contest in votes"
				:key="`vote-${contest.roundId}`"
				:to="`/super-league/vote?roundId=${contest.roundId}`"
				icon="i-tabler-notes"
				size="lg"
				>Vote for levels<span v-if="votes.length > 1"> — {{ contest.name }}</span></UButton
			>
			<UButton
				v-if="showRoundResults && round && results.length === 0"
				:to="superLeagueVotesPath(round.seasonId, round.round)"
				icon="i-tabler-chart-bar"
				color="neutral"
				variant="soft"
				size="lg"
				>{{ t('zsl.voting.resultsTitle') }}</UButton
			>
			<VoteResultsNavigation
				:contests="contests"
				:season-id="seasonId"
				:current-round-id="currentRoundId"
			/>
		</div>
	</div>
</template>
