<template>
	<DataTableFrame>
		<table class="w-full text-left text-xs sm:text-sm">
			<thead class="bg-muted/70 text-muted-foreground">
				<tr>
					<th class="px-1 py-3 sm:px-4">{{ t('tournaments.rank') }}</th>
					<th class="px-1 py-3 sm:px-4">{{ t('tournaments.player') }}</th>
					<th class="px-1 py-3 sm:px-4 text-right">
						<span class="mr-9">{{ t('tournaments.time') }}</span>
					</th>
					<th class="px-1 py-3 sm:px-4 text-right">{{ t('tournaments.points') }}</th>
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
					<td class="p-0 text-right font-semibold tabular-nums">
						<DataTableCellLink
							:to="recordPath(row)"
							class="flex items-center justify-end px-1 sm:px-4"
							@click.capture="beginTransition($event, row)"
							><RecordTime
								:time="row.time"
								:medal="row.medal"
								:delta-from="fastestTime"
								:delta-label="t('tournaments.delta')"
								:style="
									transition.sourceStyle(
										transitionScope,
										'record',
										row.recordId,
										'metric',
									)
								"
								data-shared-transition-source="metric"
						/></DataTableCellLink>
					</td>
					<td class="p-0 text-right font-bold tabular-nums">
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
import { formatTime } from '~/utils/recordTime'
import type { SupporterMap } from '~/utils/supporters'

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
	{ width: 'ml-auto w-16' },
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
			metric: formatTime(row.time),
		},
	})
}
</script>
