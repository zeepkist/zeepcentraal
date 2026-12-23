<template>
	<DataTableFrame>
		<table class="w-full table-fixed text-left text-sm" :class="tableWidthClass">
			<colgroup>
				<col class="w-20" />
				<col />
				<col v-if="showTime" class="w-10" />
				<col v-if="showTime" class="w-36" />
				<col v-if="showDeltaColumn" class="w-28" />
				<col v-if="showLevelsPlayed" class="w-36" />
				<col v-for="label in roundLabels" :key="label" class="w-22" />
				<col class="w-32" />
			</colgroup>
			<thead class="bg-muted/70 text-muted-foreground">
				<tr>
					<th class="px-4 py-3" scope="col">{{ labels.position }}</th>
					<th class="px-4 py-3" scope="col">{{ labels.player }}</th>
					<th v-if="showTime" scope="col">
						<span class="sr-only">{{ t('medals.column') }}</span>
					</th>
					<th v-if="showTime" class="px-4 py-3" scope="col">{{ labels.time }}</th>
					<th v-if="showDeltaColumn" class="px-4 py-3" scope="col">
						{{ labels.delta }}
					</th>
					<th v-if="showLevelsPlayed" class="px-4 py-3" scope="col">
						{{ labels.levelsPlayed }}
					</th>
					<th v-for="label in roundLabels" :key="label" class="px-4 py-3" scope="col">
						{{ label }}
					</th>
					<th class="px-4 py-3" scope="col">{{ labels.points }}</th>
				</tr>
			</thead>
			<DataTableSkeletonRows v-if="pending" :cells="skeletonCells" />
			<tbody v-else>
				<DataTableRow
					v-for="row in standings"
					:key="row.userId"
					:viewer="viewerUserId === row.userId"
					:pinned="row.pinned"
					:interactive="Boolean(row.steamId)"
				>
					<td class="p-0 font-black tabular-nums">
						<DataTableCellLink
							:to="userPath(row.steamId)"
							:aria-label="labels.openPlayer"
							class="px-4 py-3"
						>
							#{{ number.format(row.position) }}
						</DataTableCellLink>
					</td>
					<td class="p-0">
						<DataTableCellLink
							:to="userPath(row.steamId)"
							focusable
							class="flex min-w-0 items-center gap-2 px-4 py-3"
						>
							<span
								v-if="row.steamId"
								class="truncate font-semibold group-hover:text-primary"
							>
								{{ row.steamName ?? row.steamId }}
							</span>
							<span v-else class="truncate text-muted-foreground">{{
								labels.unknown
							}}</span>
							<SupporterBadge :supporter="supporters?.[row.userId]" />
							<UBadge v-if="row.pinned" color="primary" variant="soft" size="sm">
								{{ labels.yourStanding }}
							</UBadge>
						</DataTableCellLink>
					</td>
					<td v-if="showTime" class="px-2 py-3">
						<MedalBadge :tier="row.medal" compact />
					</td>
					<td v-if="showTime" class="p-0 font-semibold tabular-nums">
						<DataTableCellLink
							:to="row.recordId ? `/record/${row.recordId}` : userPath(row.steamId)"
							:aria-label="row.recordId ? undefined : labels.openPlayer"
							:focusable="!!row.recordId"
							class="px-2 py-3"
						>
							{{ row.time == null ? labels.emptyValue : formatTime(row.time) }}
						</DataTableCellLink>
					</td>
					<td v-if="showDeltaColumn" class="p-0 tabular-nums text-muted">
						<DataTableCellLink
							:to="userPath(row.steamId)"
							:aria-label="labels.openPlayer"
							class="px-4 py-3"
						>
							{{
								row.time == null || fastestTime === undefined
									? labels.emptyValue
									: (formatTournamentDelta(row.time, fastestTime) ??
										labels.emptyValue)
							}}
						</DataTableCellLink>
					</td>
					<td v-if="showLevelsPlayed" class="p-0 font-semibold tabular-nums">
						<DataTableCellLink
							:to="userPath(row.steamId)"
							:aria-label="labels.openPlayer"
							class="px-4 py-3"
						>
							{{
								row.levelsPlayed == null
									? labels.emptyValue
									: number.format(row.levelsPlayed)
							}}
						</DataTableCellLink>
					</td>
					<td
						v-for="(_, index) in roundLabels"
						:key="index"
						class="p-0 font-semibold tabular-nums"
					>
						<DataTableCellLink
							:to="userPath(row.steamId)"
							:aria-label="labels.openPlayer"
							class="px-4 py-3"
						>
							{{
								row.roundPoints?.[index] == null
									? labels.emptyValue
									: number.format(row.roundPoints[index] ?? 0)
							}}
						</DataTableCellLink>
					</td>
					<td class="p-0 font-bold tabular-nums">
						<DataTableCellLink
							:to="userPath(row.steamId)"
							:aria-label="labels.openPlayer"
							class="px-4 py-3"
						>
							{{ number.format(row.points) }}
						</DataTableCellLink>
					</td>
				</DataTableRow>
			</tbody>
		</table>
	</DataTableFrame>
</template>

<script setup lang="ts">
import type { ZslStanding } from '~/types/app'
import type { SupporterMap } from '~/utils/supporters'
import { formatTournamentDelta } from '~/utils/tournament'

const props = withDefaults(
	defineProps<{
		standings: ZslStanding[]
		pending?: boolean
		supporters?: SupporterMap
		showTime?: boolean
		showDelta?: boolean
		fastestTime?: number
		showLevelsPlayed?: boolean
		roundLabels?: string[]
		viewerUserId?: number
		labels: {
			position: string
			player: string
			time: string
			delta: string
			points: string
			levelsPlayed: string
			openPlayer: string
			unknown: string
			yourStanding: string
			emptyValue: string
		}
	}>(),
	{ roundLabels: () => [], showDelta: false, showLevelsPlayed: false, showTime: false },
)

const { locale, t } = useAppI18n()
const number = computed(() => new Intl.NumberFormat(locale.value))
const showDeltaColumn = computed(() => props.showDelta && props.fastestTime !== undefined)
const skeletonCells = computed(() => [
	{ width: 'w-8' },
	{ width: 'w-28' },
	...(props.showTime
		? [
				{ width: 'size-5', class: 'px-2' },
				{ width: 'w-16', class: 'px-2' },
			]
		: []),
	...(showDeltaColumn.value ? [{ width: 'w-12' }] : []),
	...(props.showLevelsPlayed ? [{ width: 'w-8' }] : []),
	...props.roundLabels.map(() => ({ width: 'w-8' })),
	{ width: 'w-12' },
])
const tableWidthClass = computed(() => {
	if (props.roundLabels.length > 0) return 'min-w-[68rem]'
	if (props.showLevelsPlayed) return 'min-w-[42rem]'
	if (props.showTime) return showDeltaColumn.value ? 'min-w-[52rem]' : 'min-w-[45rem]'
	return 'min-w-[32rem]'
})

function formatTime(seconds: number) {
	const minutes = Math.floor(seconds / 60)
	return `${minutes}:${(seconds - minutes * 60).toFixed(3).padStart(6, '0')}`
}

function userPath(steamId?: string | null) {
	return steamId ? `/user/${steamId}` : undefined
}
</script>
