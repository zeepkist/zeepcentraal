export type RecordHistoryColumn =
	| 'level'
	| 'player'
	| 'rank'
	| 'time'
	| 'medal'
	| 'delta'
	| 'status'
	| 'points'
	| 'rankedPoints'
	| 'date'

export const DETAIL_TABLE_WIDTHS = {
	rank: 'w-14 sm:w-[4.5rem]',
	medal: 'w-6',
	time: 'w-[6.25rem] sm:w-[7.5rem]',
	points: 'w-15 sm:w-22',
	rankedPoints: 'w-15 sm:w-22',
	date: 'w-20 sm:w-34',
	delta: 'w-19',
	status: 'w-16',
} as const

export function recordPointsRatio(
	points: number | null | undefined,
	base: number | null | undefined,
) {
	return points != null &&
		Number.isFinite(points) &&
		base != null &&
		Number.isFinite(base) &&
		base > 0
		? points / base
		: undefined
}

export type RecordHistoryColumnOptions = {
	showLevel?: boolean
	showPlayer?: boolean
	rankFirst?: boolean
	showStatus?: boolean
	showDelta?: boolean
}

export function getRecordHistoryColumns({
	showLevel = true,
	showPlayer = false,
	rankFirst = false,
	showStatus = false,
	showDelta = false,
}: RecordHistoryColumnOptions = {}): RecordHistoryColumn[] {
	const entityColumns: RecordHistoryColumn[] = []
	if (showLevel) entityColumns.push('level')
	if (showPlayer) entityColumns.push('player')

	return [
		...(rankFirst ? (['rank'] as const) : []),
		...entityColumns,
		...(showStatus ? (['status'] as const) : []),
		...(!rankFirst ? (['rank'] as const) : []),
		'medal',
		'time',
		...(showDelta ? (['delta'] as const) : []),
		'points',
		'rankedPoints',
		'date',
	]
}
