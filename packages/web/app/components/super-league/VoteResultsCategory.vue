<script setup lang="ts">
import * as Chart from 'vccs'

import type { VoteResultCategory } from '~/utils/superLeagueVoteResults'
import { voteResultChartData } from '~/utils/superLeagueVoteResults'

const props = defineProps<{
	category: VoteResultCategory
	title: string
	votedLevels: Set<number>
	ownLevels: Set<number>
	open: boolean
}>()
const emit = defineEmits<{ 'update:open': [open: boolean] }>()
const tooltipPosition = shallowRef<{ x: number; y: number } | null>(null)
function moveTooltip(event: PointerEvent) {
	tooltipPosition.value = {
		x: Math.max(16, Math.min(event.clientX + 12, window.innerWidth - 304)),
		y: Math.max(16, Math.min(event.clientY + 12, window.innerHeight - 170)),
	}
}
const { t, locale } = useAppI18n()
const numberFormat = computed(
	() => new Intl.NumberFormat(locale.value, { maximumFractionDigits: 0 }),
)
const formatNumber = (value: number) => numberFormat.value.format(value)
const chartDuration = useMotionDuration(450)
const failedImages = shallowRef(new Set<number>())
function imageFailed(id: number) {
	failedImages.value = new Set([...failedImages.value, id])
}
const levels = computed(() =>
	props.category.levels.map((level) => ({
		...level,
		name: `${level.name ?? level.xxHash}${level.authorNames.length ? ` ${t('tournaments.byAuthor', { author: level.authorNames.join(' + ') })}` : ''}`,
		levelName: level.name ?? level.xxHash,
		authors: level.authorIds.map((steamId, index) => ({
			steamId,
			name: level.authorNames[index] ?? steamId,
		})),
		imageUrl: failedImages.value.has(level.levelId)
			? null
			: normaliseOgImageUrl(level.imageUrl),
		voted: props.votedLevels.has(level.levelId),
		own: props.ownLevels.has(level.levelId),
	})),
)
const chartData = computed(() => voteResultChartData(props.category.levels, props.votedLevels))
const maxVotes = computed(() => Math.max(1, ...levels.value.map((level) => level.votes)))
const height = computed(() => Math.max(200, levels.value.length * 36 + 40))
const axisLabels = computed(() =>
	chartData.value.map((level) =>
		level.name.length > 26 ? `${level.name.slice(0, 25)}…` : level.name,
	),
)
const yFormatter = (levelId: number) =>
	axisLabels.value[chartData.value.findIndex((level) => level.levelId === Number(levelId))] ?? ''
const xFormatter = (value: number | Date) =>
	Number.isInteger(Number(value)) ? formatNumber(Number(value)) : ''
const axisStyle = { fill: 'var(--ui-text)', fontFamily: 'var(--font-sans)', fontSize: 12 }
const hasVoted = computed(() => levels.value.some((level) => level.voted))
const tooltipName = (levelId: number) =>
	levels.value.find((level) => level.levelId === levelId)?.name
</script>

<template>
	<section :aria-labelledby="`vote-category-${category.voteType}`">
		<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
			<h2
				:id="`vote-category-${category.voteType}`"
				tabindex="-1"
				class="scroll-mt-28 text-xl font-semibold text-highlighted focus-visible:outline-2 focus-visible:outline-primary"
			>
				<button
					type="button"
					class="flex items-center gap-2 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
					:aria-expanded="open"
					:aria-controls="`vote-category-content-${category.voteType}`"
					@click="emit('update:open', !open)"
				>
					{{ title
					}}<UIcon
						:name="open ? 'i-tabler-chevron-up' : 'i-tabler-chevron-down'"
						class="size-5 shrink-0"
					/>
				</button>
			</h2>
			<div
				v-if="category.state === 'published'"
				class="ms-auto text-right text-sm font-semibold tabular-nums text-primary"
				:data-category-total="category.voteType"
			>
				{{
					t(
						'zsl.voting.voteCount',
						{ count: formatNumber(category.totalVotes ?? 0) },
						category.totalVotes ?? 0,
					)
				}}
				{{
					t(
						'zsl.voting.playerCount',
						{ count: formatNumber(category.uniqueVoters ?? 0) },
						category.uniqueVoters ?? 0,
					)
				}}
			</div>
		</div>
		<UCard
			v-show="open"
			:id="`vote-category-content-${category.voteType}`"
			class="overflow-hidden rounded-2xl border-border/80 bg-card shadow-sm"
			:ui="{ body: 'p-0 sm:p-0' }"
		>
			<div
				v-if="category.state === 'pending'"
				class="flex items-start gap-3 p-4 text-muted-foreground sm:p-6"
			>
				<TablerIcon name="clock" class="mt-0.5 size-5 shrink-0 text-primary" />
				<div class="space-y-1">
					<p class="font-medium text-highlighted">{{ t('zsl.voting.pending') }}</p>
					<p v-if="category.deadline">
						{{ t('zsl.voting.availableAfter') }}
						<NuxtTime
							:datetime="category.deadline"
							date-style="medium"
							time-style="short"
						/>.
					</p>
				</div>
			</div>
			<p
				v-else-if="category.state === 'unavailable'"
				class="p-4 text-muted-foreground sm:p-6"
			>
				{{ t('zsl.voting.unavailable') }}
			</p>
			<div v-else>
				<div
					v-if="category.totalVotes && levels.length"
					class="border-b border-border p-4 sm:p-6"
				>
					<div
						class="mb-3 flex flex-wrap items-center gap-4 text-xs text-muted-foreground"
						aria-hidden="true"
					>
						<span class="flex items-center gap-2"
							><span class="size-2 rounded-full bg-chart-1" />{{
								t('zsl.voting.votes')
							}}</span
						>
						<span v-if="hasVoted" class="flex items-center gap-2"
							><span class="size-2 rounded-full bg-chart-3" />{{
								t('zsl.voting.youVoted')
							}}</span
						>
					</div>
					<ClientOnly>
						<div
							class="vote-results-chart vue-chrts max-h-128 overflow-y-auto"
							role="img"
							:aria-label="`${title}: ${t('zsl.voting.chartDescription')}`"
							@pointermove.passive="moveTooltip"
							@pointerdown.passive="moveTooltip"
							@pointerleave="tooltipPosition = null"
							@scroll.passive="tooltipPosition = null"
						>
							<Chart.ResponsiveContainer width="100%" :height="height">
								<Chart.BarChart
									:data="chartData"
									layout="vertical"
									bar-category-gap="30%"
									:margin="{ top: 8, right: 16, bottom: 8, left: 0 }"
								>
									<Chart.CartesianGrid
										:horizontal="false"
										stroke="var(--ui-border)"
										stroke-dasharray="3 3"
									/>
									<Chart.XAxis
										type="number"
										:tick-formatter="xFormatter"
										:tick-count="5"
										:allow-decimals="false"
										:tick-text-props="axisStyle"
										:tick-line="false"
										:axis-line="false"
									/>
									<Chart.YAxis
										data-key="levelId"
										type="category"
										:width="190"
										:tick-formatter="yFormatter"
										:interval="0"
										:tick-text-props="axisStyle"
										:tick-line="false"
										:axis-line="false"
									/>
									<Chart.Bar
										data-key="votes"
										stack-id="votes"
										fill="var(--chart-1)"
										:radius="[0, 5, 5, 0]"
										:is-animation-active="chartDuration !== 0"
										:transition="{
											duration: chartDuration / 1000,
											ease: 'easeOut',
										}"
									/>
									<Chart.Bar
										data-key="votedVotes"
										stack-id="votes"
										fill="var(--chart-3)"
										:radius="[0, 5, 5, 0]"
										:is-animation-active="chartDuration !== 0"
										:transition="{
											duration: chartDuration / 1000,
											ease: 'easeOut',
										}"
									/>
									<!-- Custom portal escapes scrolling; hide the empty native tooltip wrapper. -->
									<Chart.Tooltip
										:cursor="false"
										:is-animation-active="false"
										:style="{ display: 'none' }"
									>
										<template #content="{ payload, active }">
											<Teleport to="body">
												<div
													v-if="
														active &&
														tooltipPosition &&
														payload[0]?.payload
													"
													role="tooltip"
													class="pointer-events-none fixed z-50 max-w-72 wrap-break-word rounded-xl border border-border bg-card p-3 font-sans text-sm shadow-xl"
													:style="{
														left: `${tooltipPosition.x}px`,
														top: `${tooltipPosition.y}px`,
													}"
												>
													<p class="font-semibold text-highlighted">
														{{
															tooltipName(payload[0].payload.levelId)
														}}
													</p>
													<p
														class="mt-1 tabular-nums text-muted-foreground"
													>
														{{
															formatNumber(
																payload[0].payload.totalVotes,
															)
														}}
														{{ t('zsl.voting.votes') }}
													</p>
												</div>
											</Teleport>
										</template>
									</Chart.Tooltip>
								</Chart.BarChart>
							</Chart.ResponsiveContainer>
						</div>
						<template #fallback>
							<ol
								class="max-h-128 space-y-2 overflow-y-auto"
								:aria-label="t('zsl.voting.chartDescription')"
							>
								<li
									v-for="level in levels"
									:key="level.levelId"
									class="grid grid-cols-[minmax(0,12rem)_minmax(0,1fr)_auto] items-center gap-3 text-sm"
								>
									<span class="truncate" :title="level.levelName">{{
										level.levelName
									}}</span>
									<span
										class="h-2 rounded-full bg-chart-1"
										:class="{ 'bg-chart-3': level.voted }"
										:style="{ width: `${(100 * level.votes) / maxVotes}%` }"
										aria-hidden="true"
									/>
									<strong class="text-right tabular-nums">{{
										formatNumber(level.votes)
									}}</strong>
								</li>
							</ol>
						</template>
					</ClientOnly>
				</div>
				<p v-else class="p-4 text-sm text-muted-foreground sm:p-6">
					{{ levels.length ? t('zsl.voting.noVotes') : t('zsl.voting.noLevels') }}
				</p>
				<ol
					v-if="levels.length"
					class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,9rem),1fr))] gap-3 p-4 sm:grid-cols-[repeat(auto-fill,minmax(12rem,1fr))]"
					:aria-label="title"
				>
					<li
						v-for="(level, index) in levels"
						:key="level.levelId"
						:data-result-level="level.levelId"
						class="flex min-w-0 flex-col overflow-hidden rounded-xl border"
						:class="level.voted ? 'border-info bg-info/10' : 'border-border bg-card'"
					>
						<div class="relative aspect-[2.15] shrink-0 bg-muted">
							<NuxtLink
								:to="`/level/${level.xxHash}`"
								tabindex="-1"
								aria-hidden="true"
								class="absolute inset-0"
							>
								<NuxtImg
									v-if="level.imageUrl"
									:src="level.imageUrl"
									alt=""
									width="192"
									height="108"
									loading="lazy"
									class="size-full object-cover"
									@error="imageFailed(level.levelId)"
								/>
								<ShowcaseMedia v-else />
							</NuxtLink>
							<span
								class="pointer-events-none absolute start-0 top-0 rounded-ee-lg bg-card px-2 py-1 text-xs font-black tabular-nums"
								>#{{ index + 1 }}</span
							>
						</div>
						<div class="flex min-w-0 flex-1 items-center gap-2 p-2.5">
							<div class="min-w-0 flex-1 space-y-1">
								<h3
									class="wrap-anywhere text-sm leading-tight font-black text-highlighted"
								>
									<NuxtLink
										:to="`/level/${level.xxHash}`"
										class="hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
										>{{ level.levelName }}</NuxtLink
									>
								</h3>
								<p
									v-if="level.authors.length"
									class="wrap-anywhere text-xs text-muted-foreground"
								>
									<template
										v-for="(author, authorIndex) in level.authors"
										:key="author.steamId"
										>{{ authorIndex ? ', ' : ''
										}}<NuxtLink
											:to="`/user/${author.steamId}`"
											class="hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
											>{{ author.name }}</NuxtLink
										></template
									>
								</p>
								<div v-if="level.voted || level.own" class="flex flex-wrap gap-1">
									<UBadge
										v-if="level.voted"
										color="info"
										variant="soft"
										size="sm"
										>{{ t('zsl.voting.youVoted') }}</UBadge
									>
									<UBadge
										v-if="level.own"
										color="primary"
										variant="outline"
										size="sm"
										>{{ t('zsl.voting.yourLevel') }}</UBadge
									>
								</div>
							</div>
							<strong
								class="shrink-0 text-right text-2xl font-black tabular-nums text-primary"
							>
								<span class="sr-only">{{ t('zsl.voting.votes') }}: </span
								>{{ formatNumber(level.votes) }}
							</strong>
						</div>
					</li>
				</ol>
			</div>
		</UCard>
	</section>
</template>
