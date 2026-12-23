<template>
	<ShowcasePage>
		<DataState
			:pending="levelData.detail.fetching.value && !summary"
			:error="levelData.detail.error.value?.message"
			:empty="!levelData.detail.fetching.value && !summary"
			:loading-label="t('common.loading')"
			:error-title="t('common.error')"
			:empty-title="t('levels.detail.notFound')"
		>
			<template #pending>
				<div v-if="transitionPreview" class="space-y-6">
					<SharedDetailPreview
						entity="level"
						:entity-id="xxHash"
						:preview="transitionPreview"
					/>
					<DetailColumns v-if="transitionPreview.worldRecord">
						<template #sidebar>
							<LevelWorldRecordCard
								:record="transitionPreview.worldRecord"
								:transition-id="xxHash"
								:labels="heroLabels"
							/>
						</template>
					</DetailColumns>
				</div>
				<ShowcaseHeaderSkeleton
					:facts="6"
					:fact-columns="3"
					:actions="3"
					description
					v-else
				/>
			</template>
			<template v-if="summary">
				<div class="space-y-6">
					<LevelDetailHero
						:level="summary"
						:transition-id="xxHash"
						:workshop-url="workshopUrl"
						:labels="heroLabels"
					/>

					<DetailColumns>
						<template #sidebar>
							<LevelWorldRecordCard
								:record="levelData.worldRecord.value"
								:transition-id="xxHash"
								:labels="heroLabels"
							/>
							<section aria-labelledby="medals-heading">
								<SectionHeader
									id="medals-heading"
									:title="t('levels.detail.medals.title')"
								/>
								<MedalTimes :times="summary.medals ?? {}" :labels="medalLabels" />
							</section>

							<LevelRatingsPanel
								v-if="summary.publiclyVisible"
								:hash="summary.xxHash"
								:counts="levelData.voteDistribution.value"
								:key="summary.xxHash"
								:signed-in="viewerId != null"
								:eligible="
									Boolean(
										viewerRatingState?.personalBestGlobalByUserIdAndLevelId
											?.record,
									)
								"
								:ready="Boolean(viewerRatingState)"
								:selected="viewerRatingState?.viewerVote?.value"
								@saved="refreshRatings"
							/>
							<section
								v-if="levelData.tournamentFeatures.value.length"
								aria-labelledby="level-tournaments-heading"
							>
								<SectionHeader
									id="level-tournaments-heading"
									:title="t('tournaments.features.levelTitle')"
								/>
								<div class="grid gap-3">
									<TournamentFeatureCard
										v-for="tournament in levelData.tournamentFeatures.value"
										:key="tournament.id"
										:tournament="tournament"
										:transition-scope="`level-tournaments-${xxHash}`"
									/>
								</div>
							</section>

							<LevelWorkshopSection
								v-if="summary.publiclyVisible"
								:level-id="summary.id"
							/>
						</template>
						<DetailSectionTabs
							v-model="activeDetailTab"
							:items="detailTabs"
							:label="t('levels.detail.tabs.label')"
						>
							<template #records>
								<section aria-labelledby="level-points-heading">
									<SectionHeader
										id="level-points-heading"
										:title="t('levels.detail.pointsHistory.title')"
									/>
									<DataState
										:pending="levelData.pointsHistoryQuery.fetching.value"
										:error="levelData.pointsHistoryQuery.error.value?.message"
										:empty="
											!levelData.pointsHistoryQuery.fetching.value &&
											levelData.pointsHistory.value.length === 0
										"
										:loading-label="t('common.loading')"
										:error-title="t('common.error')"
										:empty-title="t('common.empty')"
									>
										<template #pending>
											<LazyLevelPointsInsights
												:history="[]"
												:series-label="
													t('levels.detail.pointsHistory.series')
												"
												pending
											/>
										</template>
										<LazyLevelPointsInsights
											:history="levelData.pointsHistory.value"
											:series-label="t('levels.detail.pointsHistory.series')"
										/>
									</DataState>
								</section>

								<AuthorLevelsCta
									v-if="summary.publiclyVisible"
									:author-id="summary.authorId"
									:title="
										t('levels.detail.authorCta.title', {
											author: summary.authorName,
										})
									"
									:description="t('levels.detail.authorCta.description')"
									:action="t('levels.detail.authorCta.action')"
								/>

								<section aria-labelledby="personal-bests-heading">
									<SectionHeader
										id="personal-bests-heading"
										:title="t('levels.detail.personalBests.title')"
									/>
									<DataState
										:pending="
											levelData.pbPagination.isInitialPending(
												levelData.personalBests.fetching.value ||
													levelData.personalBestRanks.fetching.value ||
													levelData.viewerBest.fetching.value,
												levelData.personalBestRows.value.length,
											)
										"
										:error="
											levelData.personalBests.error.value?.message ||
											levelData.personalBestRanks.error.value?.message ||
											levelData.viewerBest.error.value?.message
										"
										:empty="levelData.personalBestRows.value.length === 0"
										:loading-label="t('common.loading')"
										:error-title="t('common.error')"
										:empty-title="t('common.empty')"
										render-pending
									>
										<template #default="{ pending }">
											<LazyRecordHistoryTable
												compact
												:supporters="supporters"
												:records="levelData.personalBestRows.value"
												:pending-rows="pending ? 7 : undefined"
												:labels="recordLabels"
												:viewer-user-id="viewerId"
												:show-level="false"
												:transition-scope="`level-personal-bests-${xxHash}`"
												live-update-label=""
												rank-first
												show-player
												show-delta
												:fastest-time="levelData.worldRecord.value?.time"
												status-mode="none"
											/>
										</template>
									</DataState>
									<CursorPagination
										class="mt-4"
										:page="levelData.personalBestPage.value"
										:can-go-previous="
											levelData.pbPagination.canGoPrevious(
												levelData.personalBestPage.value,
											)
										"
										:can-go-next="
											levelData.pbPagination.canGoNext(
												levelData.personalBestPage.value,
											)
										"
										:pending="
											levelData.personalBests.fetching.value ||
											levelData.personalBestRanks.fetching.value
										"
										v-bind="paginationLabels"
										@first="levelData.pbPagination.first()"
										@previous="
											levelData.pbPagination.previous(
												levelData.personalBestPage.value,
											)
										"
										@next="
											levelData.pbPagination.next(
												levelData.personalBestPage.value,
											)
										"
										@last="levelData.pbPagination.last()"
									/>
								</section>

								<section aria-labelledby="recent-records-heading">
									<SectionHeader
										id="recent-records-heading"
										:title="t('levels.detail.recent.title')"
									/>
									<DataState
										:pending="
											levelData.recentPagination.isInitialPending(
												levelData.recent.fetching.value,
												levelData.recentRows.value.length,
											)
										"
										:error="levelData.recent.error.value?.message"
										:empty="levelData.recentRows.value.length === 0"
										:loading-label="t('common.loading')"
										:error-title="t('common.error')"
										:empty-title="t('common.empty')"
										render-pending
									>
										<template #default="{ pending }">
											<LazyRecordHistoryTable
												compact
												:supporters="supporters"
												:records="levelData.recentRows.value"
												:pending-rows="pending ? 7 : undefined"
												:labels="recordLabels"
												:viewer-user-id="viewerId"
												:show-level="false"
												:transition-scope="`level-recent-records-${xxHash}`"
												live-update-label=""
												rank-first
												show-player
												status-mode="all"
											/>
										</template>
									</DataState>
									<CursorPagination
										class="mt-4"
										:page="levelData.recentPage.value"
										:can-go-previous="
											levelData.recentPagination.canGoPrevious(
												levelData.recentPage.value,
											)
										"
										:can-go-next="
											levelData.recentPagination.canGoNext(
												levelData.recentPage.value,
											)
										"
										:pending="levelData.recent.fetching.value"
										v-bind="paginationLabels"
										@first="levelData.recentPagination.first()"
										@previous="
											levelData.recentPagination.previous(
												levelData.recentPage.value,
											)
										"
										@next="
											levelData.recentPagination.next(
												levelData.recentPage.value,
											)
										"
										@last="levelData.recentPagination.last()"
									/>
								</section>
								<LevelSimilarSection
									v-if="summary.publiclyVisible"
									:key="summary.xxHash"
									:xx-hash="summary.xxHash"
									:viewer-id="viewerId"
								/>
							</template>

							<template #telemetry>
								<section
									:ref="levelData.splitAnalysisTarget"
									aria-labelledby="split-analysis-heading"
								>
									<SectionHeader
										id="split-analysis-heading"
										:title="t('levels.detail.splitAnalysis.title')"
										:description="t('levels.detail.splitAnalysis.description')"
									>
										<LevelSplitComparisonToggle
											v-if="hasViewerSplitComparison"
											v-model="showViewerSplitComparison"
											:show-label="splitAnalysisLabels.showMyComparison"
											:hide-label="splitAnalysisLabels.hideMyComparison"
										/>
									</SectionHeader>
									<DataState
										:pending="
											!levelData.splitAnalysisActive.value ||
											levelData.splitAnalysisQuery.fetching.value
										"
										:error="levelData.splitAnalysisQuery.error.value?.message"
										:empty="
											levelData.splitAnalysisActive.value &&
											!levelData.splitAnalysisQuery.fetching.value &&
											levelData.splitAnalysis.value.series.length === 0
										"
										:loading-label="t('common.loading')"
										:error-title="t('common.error')"
										:empty-title="t('levels.detail.splitAnalysis.empty')"
									>
										<template #pending><LoadingStatus /></template>
										<LazyLevelSplitAnalysis
											:analysis="levelData.splitAnalysis.value"
											:labels="splitAnalysisLabels"
											:show-viewer-comparison="showViewerSplitComparison"
										/>
									</DataState>
								</section>

								<section
									:ref="levelData.statisticsTarget"
									aria-labelledby="level-stats-heading"
								>
									<SectionHeader
										id="level-stats-heading"
										:title="t('levels.detail.stats.title')"
										:description="t('levels.detail.stats.description')"
									/>
									<DataState
										:pending="
											!levelData.statisticsActive.value ||
											levelData.statistics.fetching.value
										"
										:error="levelData.statistics.error.value?.message"
										:loading-label="t('common.loading')"
										:error-title="t('common.error')"
										:empty-title="t('common.empty')"
									>
										<LazyLevelTelemetryPanel
											:model="telemetryModel"
											:description="
												t('levels.detail.stats.telemetryDescription')
											"
										/>
									</DataState>
								</section>

								<section aria-labelledby="score-breakdown-heading">
									<SectionHeader
										id="score-breakdown-heading"
										:title="t('levels.detail.scoreBreakdown.title')"
										:description="t('levels.detail.scoreBreakdown.description')"
									/>
									<LazyLevelScoreBreakdown
										:model="levelData.scoreInsights.value"
										:points="summary.points"
										:vote-counts="levelData.voteDistribution.value"
										:labels="scoreBreakdownLabels"
									/>
								</section>
							</template>

							<template #ghosts>
								<ClientOnly>
									<LazyLevelGhostExplorerTab
										:active="ghostExplorerActive"
										:level-id="summary.id"
										:viewer-id="viewerId"
									/>
									<template #fallback>
										<LoadingStatus />
									</template>
								</ClientOnly>
							</template>
						</DetailSectionTabs>
					</DetailColumns>
				</div>
			</template>
		</DataState>
	</ShowcasePage>
</template>

<script setup lang="ts">
const route = useRoute('level-xxh128')
const { t, locale } = useAppI18n()
const session = useSessionStore()
const user = computed(() => session.user)
const xxHash = computed(() => String(route.params.xxh128))
const transition = useSharedViewTransition()
const transitionPreview = computed(() => transition.preview('level', xxHash.value))
defineOgImage('LevelDetail.takumi', { slug: xxHash })
const viewerId = computed(() => user.value?.id)
const levelData = useLevelDetail(xxHash, viewerId)

function refreshRatings() {
	levelData.detail.executeQuery({ requestPolicy: 'network-only' })
	levelData.viewerBest.executeQuery({ requestPolicy: 'network-only' })
}

const summary = levelData.summary
const viewerRatingState = computed(() => {
	const variables = levelData.viewerBest.operation.value?.variables
	if (
		viewerId.value != null &&
		variables?.userId === viewerId.value &&
		variables.levelId === summary.value?.id
	)
		return levelData.viewerBest.data.value
	return undefined
})
const workshopUrl = computed(() =>
	summary.value?.publiclyVisible ? steamWorkshopItemUrl(summary.value.workshopId) : undefined,
)
const telemetryModel = useLevelTelemetryModel(levelData.statistics.data)
const showViewerSplitComparison = ref(false)
type LevelDetailTab = 'records' | 'telemetry' | 'ghosts'
const activeDetailTab = ref<LevelDetailTab>('records')
const ghostExplorerActive = computed(() => activeDetailTab.value === 'ghosts')
const detailTabs = computed(() => [
	{ value: 'records' as const, label: t('levels.detail.tabs.records') },
	{ value: 'telemetry' as const, label: t('levels.detail.tabs.telemetry') },
	{ value: 'ghosts' as const, label: t('levels.detail.tabs.ghosts') },
])
const viewerSplitComparisonId = computed(
	() => levelData.splitAnalysis.value.series.find((series) => series.viewerComparison)?.recordId,
)
const hasViewerSplitComparison = computed(() => viewerSplitComparisonId.value !== undefined)
watch(viewerSplitComparisonId, () => {
	showViewerSplitComparison.value = false
})

useSeoMeta({
	robots: () =>
		summary.value?.publiclyVisible === false ? 'noindex, nofollow' : 'index, follow',
	title: () => (summary.value ? summary.value.name : t('pages.levels.seo.title')),
	description: () =>
		summary.value
			? t('levels.detail.seoDescription', { name: summary.value.name })
			: t('pages.levels.seo.description'),
})

const heroLabels = computed(() => ({
	adventure: t('common.adventure'),
	published: t('levels.detail.hero.published'),
	unknownAuthor: t('levels.detail.hero.unknownAuthor'),
	points: t('levels.detail.hero.points'),
	rating: t('levels.detail.hero.rating'),
	records: t('common.records'),
	personalBests: t('dashboard.metrics.personalBests'),
	trackLength: t('levels.detail.hero.trackLength'),
	unavailable: t('levels.detail.hero.unavailable'),
	worldRecord: t('levels.detail.worldRecord.title'),
	worldRecordSet: t('levels.detail.worldRecord.set'),
	noWorldRecordTitle: t('levels.detail.worldRecord.emptyTitle'),
	noWorldRecordDescription: t('levels.detail.worldRecord.emptyDescription'),
	workshopAction: t('levels.detail.hero.workshopAction'),
}))
const splitAnalysisLabels = computed(() => ({
	checkpoint: t('levels.detail.splitAnalysis.checkpoint'),
	finish: t('common.finish'),
	deltaTitle: t('levels.detail.splitAnalysis.deltaTitle'),
	deltaDescription: t('levels.detail.splitAnalysis.deltaDescription'),
	speedTitle: t('levels.detail.splitAnalysis.speedTitle'),
	speedDescription: t('levels.detail.splitAnalysis.speedDescription'),
	millisecondsUnit: t('dashboard.totals.units.milliseconds'),
	speedUnit: t('dashboard.totals.units.kilometresPerHour'),
	showMyComparison: t('levels.detail.splitAnalysis.showMyComparison'),
	hideMyComparison: t('levels.detail.splitAnalysis.hideMyComparison'),
}))
const medalLabels = computed(() => ({
	author: t('levels.detail.medals.author'),
	gold: t('levels.detail.medals.gold'),
	silver: t('levels.detail.medals.silver'),
	bronze: t('levels.detail.medals.bronze'),
}))
const voteNumberFormat = computed(() => new Intl.NumberFormat(locale.value))
const scoreBreakdownLabels = computed(() => ({
	stages: {
		complexity: {
			title: t('levels.detail.scoreBreakdown.stages.complexity.title'),
			description: t('levels.detail.scoreBreakdown.stages.complexity.description'),
		},
		evidence: {
			title: t('levels.detail.scoreBreakdown.stages.evidence.title'),
			description: t('levels.detail.scoreBreakdown.stages.evidence.description'),
		},
		skill: {
			title: t('levels.detail.scoreBreakdown.stages.skill.title'),
			description: t('levels.detail.scoreBreakdown.stages.skill.description'),
		},
		quality: {
			title: t('levels.detail.scoreBreakdown.stages.quality.title'),
			description: t('levels.detail.scoreBreakdown.stages.quality.description'),
		},
		length: {
			title: t('levels.detail.scoreBreakdown.stages.length.title'),
			description: t('levels.detail.scoreBreakdown.stages.length.description'),
		},
		votes: {
			title: t('levels.detail.scoreBreakdown.stages.votes.title'),
			description: t('levels.detail.scoreBreakdown.stages.votes.description'),
		},
	},
	metrics: {
		complexityConfidence: t('levels.detail.scoreBreakdown.metrics.complexityConfidence'),
		complexityScore: t('levels.detail.scoreBreakdown.metrics.complexityScore'),
		evidenceModifier: t('levels.detail.scoreBreakdown.metrics.evidenceModifier'),
		fieldStrength: t('levels.detail.scoreBreakdown.metrics.fieldStrength'),
		lengthModifier: t('levels.detail.scoreBreakdown.metrics.lengthModifier'),
		qualityModifier: t('levels.detail.scoreBreakdown.metrics.qualityModifier'),
		qualityScore: t('levels.detail.scoreBreakdown.metrics.qualityScore'),
		skillAlignment: t('levels.detail.scoreBreakdown.metrics.skillAlignment'),
		skillConfidence: t('levels.detail.scoreBreakdown.metrics.skillConfidence'),
		skillSampleSize: t('levels.detail.scoreBreakdown.metrics.skillSampleSize'),
		skillScore: t('levels.detail.scoreBreakdown.metrics.skillScore'),
		skillSeparation: t('levels.detail.scoreBreakdown.metrics.skillSeparation'),
		voteAdjustment: t('levels.detail.scoreBreakdown.metrics.voteAdjustment'),
	},
	formula: {
		base: t('levels.detail.scoreBreakdown.formula.base'),
		result: t('levels.detail.scoreBreakdown.formula.result'),
		points: t('levels.detail.scoreBreakdown.formula.points'),
		summary: (values: {
			base: string
			quality: string
			evidence: string
			length: string
			votes: string
			result: string
		}) => t('levels.detail.scoreBreakdown.formula.summary', values),
	},
	votes: {
		title: t('levels.detail.scoreBreakdown.votes.title'),
		description: t('levels.detail.scoreBreakdown.votes.description'),
	},
	voteDistribution: {
		ariaLabel: t('levels.detail.scoreBreakdown.votes.ariaLabel'),
		empty: t('levels.detail.scoreBreakdown.votes.empty'),
		total: (count: number) =>
			t('levels.detail.scoreBreakdown.votes.total', {
				count: voteNumberFormat.value.format(count),
			}),
	},
	confidence: t('levels.detail.scoreBreakdown.confidence'),
	inspector: t('levels.detail.scoreBreakdown.inspector'),
	unavailable: t('levels.detail.scoreBreakdown.unavailable'),
	notAvailable: t('levels.detail.scoreBreakdown.notAvailable'),
	included: t('levels.detail.scoreBreakdown.included'),
	excluded: t('levels.detail.scoreBreakdown.excluded'),
}))
const recordLabels = computed(() => ({
	rank: t('common.rank'),
	player: t('common.user'),
	level: t('common.level'),
	unknownPlayer: t('common.unknownPlayer'),
	time: t('common.time'),
	delta: t('common.delta'),
	status: t('pages.records.table.status'),
	points: t('common.points'),
	pointsHelp: t('pages.records.table.pointsHelp'),
	rankedPoints: t('common.rankedPoints'),
	rankedPointsHelp: t('pages.records.table.rankedPointsHelp'),
	levelPoints: t('common.levelPoints'),
	personalBest: t('common.personalBest'),
	worldRecord: t('common.worldRecord'),
	date: t('common.set'),
	notRanked: t('common.unavailable'),
	decayPercentage: t('pages.records.table.decayPercentage'),
	openRecord: t('pages.records.table.openRecord', {
		level: summary.value?.name ?? t('common.level'),
	}),
}))
const paginationLabels = computed(() => ({
	label: t('common.pagination'),
	loadingLabel: t('common.loading'),
	firstLabel: t('common.first'),
	previousLabel: t('common.previous'),
	nextLabel: t('common.next'),
	lastLabel: t('common.last'),
}))

const { supporters } = useSupporterBadges()

await levelData.prefetchCritical()
</script>
