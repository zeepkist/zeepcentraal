<template>
	<DataTableFrame>
		<table class="w-full table-fixed text-left text-sm" :class="tableWidthClass">
			<colgroup>
				<col class="w-20" />
				<col />
				<col v-if="showTime" class="w-36" />
				<col v-if="showLevelsPlayed" class="w-36" />
				<col v-for="label in roundLabels" :key="label" class="w-22" />
				<col class="w-32" />
			</colgroup>
			<thead class="bg-muted/70 text-muted-foreground">
				<tr>
					<th class="px-4 py-3" scope="col">{{ labels.position }}</th>
					<th class="px-4 py-3" scope="col">{{ labels.player }}</th>
					<th v-if="showTime" class="px-2 py-3 text-right" scope="col">
						<span class="mr-9">{{ labels.time }}</span>
					</th>
					<th v-if="showLevelsPlayed" class="px-4 py-3" scope="col">
						{{ labels.levelsPlayed }}
					</th>
					<th v-for="label in roundLabels" :key="label" class="px-4 py-3" scope="col">
						{{ label }}
					</th>
					<th class="px-4 py-3 text-right" scope="col">{{ labels.points }}</th>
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
							#{{ formatNumber(row.position) }}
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
					<td v-if="showTime" class="p-0 text-right font-semibold tabular-nums">
						<DataTableCellLink
							:to="row.recordId ? `/record/${row.recordId}` : userPath(row.steamId)"
							:aria-label="row.recordId ? undefined : labels.openPlayer"
							:focusable="!!row.recordId"
							class="flex items-center justify-end px-2"
						>
							<RecordTime
								v-if="row.time != null"
								:time="row.time"
								:medal="row.medal"
								:delta-from="fastestTime"
								:delta-label="labels.delta"
							/><template v-else>{{ labels.emptyValue }}</template>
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
									: formatNumber(row.levelsPlayed)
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
									: formatNumber(row.roundPoints[index] ?? 0)
							}}
						</DataTableCellLink>
					</td>
					<td class="p-0 text-right font-bold tabular-nums">
						<DataTableCellLink
							:to="userPath(row.steamId)"
							:aria-label="labels.openPlayer"
							class="px-4 py-3"
						>
							{{ formatNumber(row.points) }}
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

const props = withDefaults(
	defineProps<{
		standings: ZslStanding[]
		pending?: boolean
		supporters?: SupporterMap
		showTime?: boolean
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
	{ roundLabels: () => [], showLevelsPlayed: false, showTime: false },
)

const formatNumber = useFormatNumber()
const skeletonCells = computed(() => [
	{ width: 'w-8' },
	{ width: 'w-28' },
	...(props.showTime ? [{ width: 'ml-auto w-20', class: 'px-2' }] : []),
	...(props.showLevelsPlayed ? [{ width: 'w-8' }] : []),
	...props.roundLabels.map(() => ({ width: 'w-8' })),
	{ width: 'w-12' },
])
const tableWidthClass = computed(() => {
	if (props.roundLabels.length > 0) return 'min-w-[68rem]'
	if (props.showLevelsPlayed) return 'min-w-[42rem]'
	if (props.showTime) return 'min-w-[45rem]'
	return 'min-w-[32rem]'
})

function userPath(steamId?: string | null) {
	return steamId ? `/user/${steamId}` : undefined
}
</script>
