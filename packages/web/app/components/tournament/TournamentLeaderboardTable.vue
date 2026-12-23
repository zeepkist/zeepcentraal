<template>
	<DataTableFrame>
		<table class="w-full text-left text-xs sm:text-sm">
			<thead class="bg-muted/70 text-muted-foreground">
				<tr>
					<th class="px-1 py-3 sm:px-4">{{ t('tournaments.rank') }}</th>
					<th class="px-1 py-3 sm:px-4">{{ t('tournaments.player') }}</th>
					<th class="hidden px-4 py-3 sm:table-cell">{{ t('medals.column') }}</th>
					<th class="px-1 py-3 sm:px-4">{{ t('tournaments.time') }}</th>
					<th class="hidden px-4 py-3 sm:table-cell">{{ t('tournaments.delta') }}</th>
					<th class="px-1 py-3 sm:px-4">{{ t('tournaments.points') }}</th>
					<th class="px-1 py-3 sm:px-4 text-right">{{ t('common.set') }}</th>
				</tr>
			</thead>
			<DataTableSkeletonRows
				v-if="pending"
				:cells="skeletonCells"
				cell-class="px-1 py-3 sm:px-4"
			/>
			<tbody v-else>
				<DataTableRow
					v-for="row in standings"
					:key="row.userId"
					:viewer="viewerUserId === row.userId"
					:pinned="row.pinned"
					interactive
				>
					<td class="p-0 font-black tabular-nums">
						<DataTableCellLink :to="recordPath(row)" class="px-1 py-3 sm:px-4"
							>#{{ row.rank }}</DataTableCellLink
						>
					</td>
					<td class="p-0">
						<DataTableCellLink
							:to="playerPath(row)"
							focusable
							class="wrap-anywhere px-1 py-3 sm:px-4 font-semibold group-hover:text-primary"
							><span
								:style="
									transition.sourceStyle(
										transitionScope,
										'record',
										row.recordId,
										'title',
									)
								"
								data-shared-transition-source="title"
								>{{
									row.steamName ?? row.steamId ?? t('tournaments.unknownPlayer')
								}}</span
							>
							<SupporterBadge :supporter="supporters?.[row.userId]" />
							<UBadge v-if="row.pinned" class="ml-2" size="sm" variant="soft">{{
								t('tournaments.yourStanding')
							}}</UBadge></DataTableCellLink
						>
					</td>
					<td class="hidden px-4 py-3 sm:table-cell"><MedalBadge :tier="row.medal" /></td>
					<td class="p-0 font-semibold tabular-nums">
						<DataTableCellLink
							:to="recordPath(row)"
							class="px-1 py-3 sm:px-4"
							@click.capture="beginTransition($event, row)"
							><span
								:style="
									transition.sourceStyle(
										transitionScope,
										'record',
										row.recordId,
										'metric',
									)
								"
								data-shared-transition-source="metric"
								>{{ formatTournamentTime(row.time) }}</span
							></DataTableCellLink
						>
					</td>
					<td class="hidden p-0 tabular-nums text-muted sm:table-cell">
						<DataTableCellLink :to="recordPath(row)" class="px-1 py-3 sm:px-4">{{
							fastestTime === undefined
								? '—'
								: (formatTournamentDelta(row.time, fastestTime) ?? '—')
						}}</DataTableCellLink>
					</td>
					<td class="p-0 font-bold tabular-nums">
						<DataTableCellLink :to="recordPath(row)" class="px-1 py-3 sm:px-4">{{
							number.format(row.points)
						}}</DataTableCellLink>
					</td>
					<td class="p-0 tabular-nums">
						<DataTableCellLink
							:to="recordPath(row)"
							class="px-1 py-3 sm:px-4 text-right"
							><RecordDate
								v-if="row.setAt"
								:datetime="row.setAt"
								:show-full-date="!active"
								tournament
							/><template v-else>{{
								t('common.unavailable')
							}}</template></DataTableCellLink
						>
					</td>
				</DataTableRow>
			</tbody>
		</table>
	</DataTableFrame>
</template>

<script setup lang="ts">
import type { TournamentStanding } from '~/types/tournament'
import type { SupporterMap } from '~/utils/supporters'
import { formatTournamentDelta, formatTournamentTime } from '~/utils/tournament'

const props = defineProps<{
	standings: TournamentStanding[]
	pending?: boolean
	supporters?: SupporterMap
	viewerUserId?: number
	fastestTime?: number
	active: boolean
	transitionScope: string
}>()
const skeletonCells = [
	{ width: 'w-8' },
	{ width: 'w-24' },
	{ width: 'w-5', class: 'hidden sm:table-cell' },
	{ width: 'w-16' },
	{ width: 'w-12', class: 'hidden sm:table-cell' },
	{ width: 'w-10' },
	{ width: 'ml-auto w-16' },
]
const { locale, t } = useAppI18n()
const transition = useSharedViewTransition()
const number = computed(() => new Intl.NumberFormat(locale.value))
const recordPath = (row: TournamentStanding) => `/record/${row.recordId}`
const playerPath = (row: TournamentStanding) =>
	row.steamId ? `/user/${row.steamId}` : recordPath(row)

function beginTransition(event: MouseEvent, row: TournamentStanding) {
	transition.begin({
		event,
		entity: 'record',
		entityId: row.recordId,
		scope: props.transitionScope,
		targetRoute: recordPath(row),
		preview: {
			title: row.steamName ?? row.steamId ?? t('tournaments.unknownPlayer'),
			metric: formatTournamentTime(row.time),
		},
	})
}
</script>
