<template>
	<section :aria-labelledby="id">
		<SectionHeader :id="id" :title="labels.title" />

		<div class="mb-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-1">
			<USelect
				:model-value="selectedSeasonId"
				:items="seasons"
				value-key="value"
				label-key="label"
				icon="i-tabler-trophy"
				:aria-label="labels.season"
				:disabled="seasons.length === 0"
				@update:model-value="selectSeason"
			/>
			<UButton
				:to="standingsTo"
				color="primary"
				variant="soft"
				icon="i-tabler-list-numbers"
				:disabled="!standingsTo"
				class="justify-center"
			>
				{{ labels.viewStandings }}
			</UButton>
		</div>

		<DataState
			:pending="pending"
			:error="error"
			:empty="seasons.length === 0"
			:loading-label="labels.loading"
			:error-title="labels.error"
			:empty-title="labels.noSeasons"
		>
			<div v-if="season" class="space-y-3">
				<div class="grid grid-cols-3 gap-2">
					<div class="rounded-xl border border-border bg-card/70 p-3">
						<p class="text-xs text-muted-foreground">{{ labels.position }}</p>
						<p class="mt-1 text-lg font-black tabular-nums text-highlighted">
							{{
								season.position == null
									? labels.emptyValue
									: `#${number.format(season.position)}`
							}}
						</p>
					</div>
					<div class="rounded-xl border border-border bg-card/70 p-3">
						<p class="text-xs text-muted-foreground">{{ labels.points }}</p>
						<p class="mt-1 text-lg font-black tabular-nums text-highlighted">
							{{
								season.points == null
									? labels.emptyValue
									: number.format(season.points)
							}}
						</p>
					</div>
					<div class="rounded-xl border border-border bg-card/70 p-3">
						<p class="text-xs text-muted-foreground">{{ labels.roundsEntered }}</p>
						<p class="mt-1 text-lg font-black tabular-nums text-highlighted">
							{{ number.format(season.rounds.length) }}
						</p>
					</div>
				</div>

				<div
					v-if="season.schedule.length > 0"
					class="overflow-hidden rounded-xl border border-border"
				>
					<table class="w-full table-fixed text-xs" :aria-label="labels.roundResults">
						<colgroup>
							<col />
							<col :class="DETAIL_TABLE_WIDTHS.rank" />
							<col :class="DETAIL_TABLE_WIDTHS.points" />
						</colgroup>
						<thead class="bg-muted/60 text-muted-foreground">
							<tr>
								<th scope="col" class="p-2 text-left">
									{{ t('users.profile.superLeague.roundLabel') }}
								</th>
								<th scope="col" class="p-2 text-right">{{ t('common.rank') }}</th>
								<th scope="col" class="p-2 text-right">{{ t('common.points') }}</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-border">
							<tr v-for="round in season.schedule" :key="round.id">
								<th scope="row" class="p-2 text-left">
									<span
										class="block truncate font-semibold"
										:title="round.name"
										>{{ round.name || labels.round(round.round) }}</span
									>
									<span class="block font-normal text-muted-foreground"
										><NuxtTime
											v-if="round.eventDate"
											:datetime="round.eventDate"
											:locale="locale"
											day="numeric"
											month="short"
											year="numeric"
										/><template v-else>{{
											labels.round(round.round)
										}}</template></span
									>
								</th>
								<td class="p-2 text-right tabular-nums">
									{{
										round.position == null
											? labels.emptyValue
											: `#${number.format(round.position)}`
									}}
								</td>
								<td
									class="p-2 text-right tabular-nums"
									:class="{
										'font-bold': round.counted,
										'text-muted-foreground': !round.counted,
									}"
									:title="
										round.points != null && !round.counted
											? labels.excluded(season.bestOf)
											: undefined
									"
								>
									{{
										round.points == null
											? labels.emptyValue
											: number.format(round.points)
									}}
								</td>
							</tr>
						</tbody>
					</table>
					<p class="border-t border-border p-2 text-xs text-muted-foreground">
						{{ labels.bestOf(season.bestOf) }}
					</p>
				</div>
				<div
					v-else
					class="rounded-xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground"
				>
					{{ labels.noResults }}
				</div>
			</div>
		</DataState>
	</section>
</template>

<script setup lang="ts">
import type { UserSuperLeagueSummary } from '~/types/app'
import { DETAIL_TABLE_WIDTHS } from '~/utils/recordHistoryColumns'

defineProps<{
	id: string
	selectedSeasonId?: number
	seasons: Array<{ label: string; value: number }>
	season: UserSuperLeagueSummary | null
	standingsTo?: string
	pending: boolean
	error?: string | null
	labels: {
		title: string
		season: string
		viewStandings: string
		position: string
		points: string
		roundsEntered: string
		roundResults: string
		bestOf: (count: number) => string
		round: (round: number) => string
		excluded: (count: number) => string
		noSeasons: string
		noResults: string
		loading: string
		error: string
		emptyValue: string
	}
}>()

const emit = defineEmits<{ 'update:selectedSeasonId': [value: number] }>()
const { locale, t } = useAppI18n()
const number = computed(() => new Intl.NumberFormat(locale.value))

function selectSeason(value: unknown) {
	const seasonId = Number(value)
	if (Number.isInteger(seasonId) && seasonId > 0) emit('update:selectedSeasonId', seasonId)
}
</script>
