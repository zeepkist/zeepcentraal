<script setup lang="ts">
import type { UserTrackTournamentResult } from '~/types/tournament'
import { formatTime } from '~/utils/recordTime'
import { formatTournamentPeriod, isTrackTournamentActive, tournamentPath } from '~/utils/tournament'

const props = defineProps<{
	results: UserTrackTournamentResult[]
	pending: boolean
	error?: string
	canGoPrevious: boolean
	canGoNext: boolean
}>()
const emit = defineEmits<{ previous: []; next: [] }>()
const { locale, t } = useAppI18n()
const formatNumber = useFormatNumber()
const rows = computed(() =>
	props.results.map((result) => ({
		...result,
		active: isTrackTournamentActive(result),
		to: tournamentPath(result.type, result.slug),
		period: formatTournamentPeriod(result.type, result.slug, locale.value, (period) =>
			t('tournaments.weeklyPeriod', period),
		),
		formattedTime: formatTime(result.time, { fullPrecision: true }),
	})),
)

function previous() {
	if (props.canGoPrevious && !props.pending) emit('previous')
}

function next() {
	if (props.canGoNext && !props.pending) emit('next')
}
</script>

<template>
	<div>
		<DataState
			:pending="pending"
			:error="error"
			:empty="results.length === 0"
			:loading-label="t('common.loading')"
			:error-title="t('common.error')"
			:empty-title="t('users.profile.trackTournaments.noResults')"
		>
			<ul class="space-y-3">
				<li v-for="row in rows" :key="row.id">
					<NuxtLink
						:to="row.to"
						class="group block min-w-0 overflow-hidden rounded-xl border border-border bg-card hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
					>
						<div class="flex items-center gap-2.5 p-3">
							<div
								class="relative aspect-[14/9] w-14 shrink-0 overflow-hidden rounded-md bg-muted"
							>
								<NuxtImg
									v-if="row.imageUrl"
									:src="row.imageUrl"
									alt=""
									format="avif"
									width="160"
									height="103"
									sizes="56px"
									class="absolute inset-0 size-full object-cover"
									loading="lazy"
								/>
								<div v-else class="absolute inset-0 grid place-items-center">
									<TablerIcon
										name="photo-off"
										class="size-5 text-muted-foreground"
									/>
								</div>
							</div>
							<div class="min-w-0 flex-1">
								<h3
									class="flex min-w-0 items-center gap-1.5 text-sm font-black text-highlighted group-hover:text-primary"
								>
									<TournamentLiveBadge v-if="row.active" class="shrink-0" />
									<span class="truncate" :title="row.levelName ?? undefined">{{
										row.levelName ?? t('common.unavailable')
									}}</span>
								</h3>
								<p
									class="truncate text-xs text-muted-foreground"
									:title="
										row.authorName
											? t('tournaments.byAuthor', { author: row.authorName })
											: undefined
									"
								>
									{{ row.period }}
								</p>
							</div>
							<UTooltip
								><div class="shrink-0 text-right tabular-nums">
									<p class="text-sm font-black">#{{ formatNumber(row.rank) }}</p>
									<p class="text-xs text-muted-foreground">
										{{
											t('tournaments.pointsValue', {
												points: formatNumber(row.points),
											})
										}}
									</p>
								</div>
								<template #content
									><span class="tabular-nums"
										>{{ t('tournaments.time') }}
										<strong>{{ row.formattedTime }}</strong></span
									></template
								></UTooltip
							>
						</div>
					</NuxtLink>
				</li>
			</ul>
		</DataState>
		<nav
			v-if="canGoPrevious || canGoNext"
			class="mt-3 flex items-center justify-between gap-2"
			:aria-label="t('users.profile.trackTournaments.pagination')"
		>
			<UButton
				color="neutral"
				variant="soft"
				icon="i-tabler-chevron-left"
				:disabled="!canGoPrevious || pending"
				@click="previous"
			>
				{{ t('common.previous') }}
			</UButton>
			<UButton
				color="neutral"
				variant="soft"
				trailing-icon="i-tabler-chevron-right"
				:disabled="!canGoNext || pending"
				@click="next"
			>
				{{ t('common.next') }}
			</UButton>
		</nav>
	</div>
</template>
