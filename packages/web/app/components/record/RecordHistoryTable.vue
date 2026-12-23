<template>
	<DataTableFrame>
		<span class="sr-only" aria-live="polite">
			{{ highlightedRecordIds?.size ? liveUpdateLabel : '' }}
		</span>
		<table
			class="w-full table-fixed text-left text-sm"
			:class="tableMinWidth"
			:aria-busy="pendingRows ? true : undefined"
		>
			<colgroup>
				<col v-for="column in columns" :key="column" :class="columnWidth(column)" />
			</colgroup>
			<thead class="bg-muted/70 text-muted-foreground">
				<tr>
					<th
						v-for="column in columns"
						:key="column"
						:class="[
							compact ? (compactHeaderPadding[column] ?? 'px-2 py-3') : 'px-4 py-3',
							column === 'date' && 'text-right',
						]"
						scope="col"
					>
						<RecordPointsHeader
							v-if="column === 'points'"
							:label="labels.points"
							:help="labels.pointsHelp"
						/>
						<RecordPointsHeader
							v-else-if="column === 'rankedPoints'"
							:label="labels.rankedPoints"
							:help="labels.rankedPointsHelp"
						/>
						<span v-else-if="compact && column === 'medal'" class="sr-only">{{
							columnLabel(column)
						}}</span>
						<template v-else>{{ columnLabel(column) }}</template>
					</th>
				</tr>
			</thead>
			<tbody v-if="pendingRows" aria-hidden="true">
				<DataTableRow
					v-for="index in pendingRows"
					:key="index"
					:compact="compact"
					:class="compact ? 'h-[52px]' : 'h-11'"
				>
					<td
						v-for="column in columns"
						:key="column"
						:class="compact ? (compactHeaderPadding[column] ?? 'px-2') : 'px-4'"
					>
						<USkeleton v-if="column === 'medal'" class="mx-auto size-6 rounded-full" />
						<template
							v-else-if="
								compact && (column === 'points' || column === 'rankedPoints')
							"
						>
							<USkeleton class="h-4 w-9" />
							<USkeleton class="mt-1 h-3 w-7" />
						</template>
						<USkeleton
							v-else
							class="h-4 max-w-full"
							:class="{
								'w-3/4 max-w-40': column === 'level' || column === 'player',
								'ml-auto w-20': column === 'date',
								'w-9':
									column !== 'level' && column !== 'player' && column !== 'date',
							}"
						/>
					</td>
				</DataTableRow>
			</tbody>
			<tbody v-else>
				<DataTableRow
					v-for="record in records"
					:key="record.id"
					:viewer="viewerUserId === record.userId"
					:pinned="record.pinned"
					:highlighted="highlightedRecordIds?.has(record.id)"
					:compact="compact"
					interactive
				>
					<template v-for="column in columns" :key="column">
						<td v-if="column === 'level'" class="p-0">
							<DataTableCellLink
								:to="levelPath(record)"
								focusable
								class="truncate px-4 py-3 font-bold group-hover:text-primary"
							>
								{{ record.levelName }}
							</DataTableCellLink>
						</td>
						<td v-else-if="column === 'player'" class="p-0">
							<DataTableCellLink
								:to="playerOrRecordPath(record)"
								:focusable="Boolean(record.userSteamId)"
								:aria-label="
									record.userSteamId ? undefined : recordAriaLabel(record)
								"
								class="truncate px-4 py-3 font-semibold group-hover:text-primary"
							>
								<span
									:class="record.userSteamId ? '' : 'text-muted-foreground'"
									:style="
										transition.sourceStyle(
											transitionScope,
											'record',
											record.id,
											'title',
										)
									"
									data-shared-transition-source="title"
								>
									{{
										record.userName ??
										record.userSteamId ??
										labels.unknownPlayer
									}}
								</span>
								<SupporterBadge :supporter="supporters?.[record.userId]" />
							</DataTableCellLink>
						</td>
						<td v-else-if="column === 'rank'" class="p-0 font-bold tabular-nums">
							<DataTableCellLink
								:to="recordPath(record)"
								:aria-label="recordAriaLabel(record)"
								:class="compact ? ['truncate', compactRankPadding] : 'px-4 py-3'"
							>
								<span v-if="record.levelPosition != null">
									#{{ number.format(record.levelPosition) }}
								</span>
								<span v-else class="text-muted-foreground">{{
									labels.notRanked
								}}</span>
							</DataTableCellLink>
						</td>
						<td v-else-if="column === 'time'" class="p-0 font-semibold tabular-nums">
							<DataTableCellLink
								:to="recordPath(record)"
								:aria-label="recordAriaLabel(record)"
								focusable
								:class="compact ? 'whitespace-nowrap py-3 pl-1 pr-2' : 'px-4 py-3'"
								@click.capture="beginTransition($event, record)"
							>
								<span
									:style="
										transition.sourceStyle(
											transitionScope,
											'record',
											record.id,
											'metric',
										)
									"
									data-shared-transition-source="metric"
								>
									{{ formatTime(record.time) }}
								</span>
							</DataTableCellLink>
						</td>
						<td v-else-if="column === 'medal'" :class="compact ? 'p-0' : 'px-4 py-3'">
							<MedalBadge :tier="record.medal" :compact="compact" />
						</td>
						<td v-else-if="column === 'delta'" class="p-0 tabular-nums text-muted">
							<DataTableCellLink
								:to="recordPath(record)"
								:aria-label="recordAriaLabel(record)"
								:class="compact ? 'truncate px-2 py-3' : 'px-4 py-3'"
							>
								{{
									fastestTime === undefined
										? labels.notRanked
										: (formatTournamentDelta(record.time, fastestTime) ??
											labels.notRanked)
								}}
							</DataTableCellLink>
						</td>
						<td v-else-if="column === 'status'" class="p-0">
							<DataTableCellLink
								:to="recordPath(record)"
								:aria-label="recordAriaLabel(record)"
								:class="compact ? 'truncate px-1 py-3' : 'px-4 py-3'"
							>
								<RecordStatusBadge
									:status="visibleStatus(record)"
									:personal-best-label="labels.personalBest"
									:world-record-label="labels.worldRecord"
								/>
							</DataTableCellLink>
						</td>
						<td v-else-if="column === 'points'" class="p-0">
							<DataTableCellLink
								:to="recordPath(record)"
								:aria-label="recordAriaLabel(record)"
							>
								<RecordPointValue
									:points="record.levelDecayedPoints"
									:compact="compact"
									:decay-multiplier="
										compact
											? recordPointsRatio(
													record.levelDecayedPoints,
													record.levelPoints,
												)
											: record.levelDecayMultiplier
									"
									:not-ranked-label="labels.notRanked"
									:decay-label="labels.decayPercentage"
								/>
							</DataTableCellLink>
						</td>
						<td v-else-if="column === 'rankedPoints'" class="p-0">
							<DataTableCellLink
								:to="recordPath(record)"
								:aria-label="recordAriaLabel(record)"
							>
								<RecordPointValue
									:points="record.playerDecayedPoints"
									:compact="compact"
									:decay-multiplier="
										compact
											? recordPointsRatio(
													record.playerDecayedPoints,
													record.levelDecayedPoints,
												)
											: record.globalDecayMultiplier
									"
									:not-ranked-label="labels.notRanked"
									:decay-label="labels.decayPercentage"
								/>
							</DataTableCellLink>
						</td>
						<td v-else class="p-0 text-right text-muted-foreground">
							<DataTableCellLink
								:to="recordPath(record)"
								:aria-label="recordAriaLabel(record)"
								:class="compact ? 'whitespace-nowrap px-2 py-3' : 'px-4 py-3'"
							>
								<RecordDate :datetime="record.dateCreated" />
							</DataTableCellLink>
						</td>
					</template>
				</DataTableRow>
			</tbody>
		</table>
	</DataTableFrame>
</template>

<script setup lang="ts">
import type { RecordHistoryRow } from '~/types/app'
import {
	DETAIL_TABLE_WIDTHS,
	getRecordHistoryColumns,
	type RecordHistoryColumn,
	recordPointsRatio,
} from '~/utils/recordHistoryColumns'
import type { SupporterMap } from '~/utils/supporters'
import { formatTournamentDelta } from '~/utils/tournament'

const props = withDefaults(
	defineProps<{
		records: RecordHistoryRow[]
		pendingRows?: number
		supporters?: SupporterMap
		transitionScope: string
		highlightedRecordIds?: ReadonlySet<number>
		liveUpdateLabel: string
		showLevel?: boolean
		showPlayer?: boolean
		rankFirst?: boolean
		showDelta?: boolean
		compact?: boolean
		fastestTime?: number
		viewerUserId?: number
		statusMode?: 'none' | 'world-record-only' | 'all'
		labels: {
			level: string
			player: string
			unknownPlayer: string
			rank: string
			time: string
			delta: string
			status: string
			personalBest: string
			worldRecord: string
			levelPoints: string
			points: string
			pointsHelp?: string
			rankedPoints: string
			rankedPointsHelp?: string
			date: string
			notRanked: string
			decayPercentage: string
			openRecord: string
		}
	}>(),
	{
		showLevel: true,
		showPlayer: false,
		rankFirst: false,
		showDelta: false,
		statusMode: 'none',
	},
)

const { locale, t } = useAppI18n()
const transition = useSharedViewTransition()
const number = computed(() => new Intl.NumberFormat(locale.value, { maximumFractionDigits: 1 }))
const compactRankPadding = 'py-3 pl-4 pr-1'
const compactHeaderPadding: Partial<Record<RecordHistoryColumn, string>> = {
	medal: 'relative p-0',
	rank: compactRankPadding,
}
const showStatus = computed(() => props.statusMode !== 'none')
const showDeltaColumn = computed(() => props.showDelta && props.fastestTime !== undefined)
const columns = computed(() =>
	getRecordHistoryColumns({
		showLevel: props.showLevel,
		showPlayer: props.showPlayer,
		rankFirst: props.rankFirst,
		showStatus: showStatus.value,
		showDelta: showDeltaColumn.value,
	}),
)
const tableMinWidth = computed(() => {
	if (props.compact && props.showLevel && props.showPlayer)
		return showDeltaColumn.value ? 'min-w-[66rem]' : 'min-w-[61rem]'
	if (props.compact) return showDeltaColumn.value ? 'min-w-[47rem]' : 'min-w-[42rem]'
	if (props.showLevel && props.showPlayer) {
		if (showStatus.value) return showDeltaColumn.value ? 'min-w-[75rem]' : 'min-w-[68rem]'
		return showDeltaColumn.value ? 'min-w-[71rem]' : 'min-w-[64rem]'
	}
	if (showStatus.value) return showDeltaColumn.value ? 'min-w-[64rem]' : 'min-w-[57rem]'
	return showDeltaColumn.value ? 'min-w-[60rem]' : 'min-w-[53rem]'
})

function columnWidth(column: RecordHistoryColumn) {
	if (props.compact && column === 'rank') return 'w-16 sm:w-[4.5rem]'
	if (props.compact && column !== 'level' && column !== 'player')
		return DETAIL_TABLE_WIDTHS[column]
	if (column === 'medal') return 'w-[5rem]'
	if (column === 'player' && props.showLevel) return 'w-[11rem]'
	if (column === 'rank') return 'w-[5rem]'
	if (column === 'time') return 'w-[5rem]'
	if (column === 'delta') return 'w-[7rem]'
	if (column === 'status') return 'w-[4rem]'
	if (column === 'points' || column === 'rankedPoints') return 'w-[8rem]'
	if (column === 'date') return 'w-[10rem]'
	return undefined
}

function columnLabel(column: RecordHistoryColumn) {
	if (column === 'medal') return t('medals.column')
	if (column === 'level') return props.labels.level
	if (column === 'player') return props.labels.player
	if (column === 'rank') return props.labels.rank
	if (column === 'time') return props.labels.time
	if (column === 'delta') return props.labels.delta
	if (column === 'status') return props.labels.status
	return props.labels.date
}

function visibleStatus(record: RecordHistoryRow) {
	if (props.statusMode === 'all') return record.pbOrWr
	return record.pbOrWr === 'world-record' ? record.pbOrWr : null
}

function formatTime(seconds: number) {
	const minutes = Math.floor(seconds / 60)
	return `${minutes}:${(seconds - minutes * 60).toFixed(3).padStart(6, '0')}`
}

function recordPath(record: RecordHistoryRow) {
	return `/record/${record.id}`
}

function levelPath(record: RecordHistoryRow) {
	return `/level/${record.levelXxHash}`
}

function playerOrRecordPath(record: RecordHistoryRow) {
	return record.userSteamId ? `/user/${record.userSteamId}` : recordPath(record)
}

function recordAriaLabel(record: RecordHistoryRow) {
	return props.labels.openRecord.replace('{level}', record.levelName)
}

function beginTransition(event: MouseEvent, record: RecordHistoryRow) {
	transition.begin({
		event,
		entity: 'record',
		entityId: record.id,
		scope: props.transitionScope,
		targetRoute: recordPath(record),
		preview: {
			title: record.userName ?? record.userSteamId ?? props.labels.unknownPlayer,
			subtitle: record.levelName,
			metric: formatTime(record.time),
		},
	})
}
</script>
