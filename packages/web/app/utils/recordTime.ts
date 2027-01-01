interface TimeOptions {
	clock?: 'minutes' | 'hours' | 'padded'
	/** Reference time in seconds. Nonzero deltas include a sign. */
	deltaFrom?: number
	fullPrecision?: boolean
}

const milliseconds = new Intl.NumberFormat('en-GB', {
	useGrouping: false,
	minimumFractionDigits: 3,
})
const decimal = new Intl.NumberFormat('en-GB', {
	useGrouping: false,
	minimumFractionDigits: 3,
	maximumFractionDigits: 20,
})

// Subtraction can add digits absent from both times (e.g. 61.1 - 61).
function timeDifference(seconds: number, reference: number) {
	const fractionDigits = (value: number) => decimal.format(value).split('.')[1]?.length ?? 0
	const places = Math.max(fractionDigits(seconds), fractionDigits(reference))
	return Number((seconds - reference).toFixed(places))
}

export function formatTime(
	seconds: number | null | undefined,
	{ fullPrecision = false, deltaFrom, clock = 'minutes' }: TimeOptions = {},
): string {
	if (seconds == null || !Number.isFinite(seconds) || (deltaFrom === undefined && seconds < 0))
		return '—'
	if (seconds === deltaFrom) return '—'
	const difference = deltaFrom === undefined ? seconds : timeDifference(seconds, deltaFrom)
	if (!Number.isFinite(difference)) return '—'
	const magnitude = Math.abs(difference)
	if (deltaFrom !== undefined && !fullPrecision && magnitude < 0.001)
		return seconds < deltaFrom ? '> -0.001' : '< +0.001'
	// Round before splitting the clock so 59.9999 carries into the next minute.
	const formatted = (fullPrecision ? decimal : milliseconds).format(magnitude)
	const [whole, fraction] = formatted.split('.')
	const total = Number(whole)
	const remainder = total % 60
	const isDelta = deltaFrom !== undefined
	const sign = !isDelta ? '' : difference < 0 ? '-' : '+'
	if (isDelta && total < 60) return sign + formatted
	const hours = isDelta || clock !== 'minutes' ? Math.floor(total / 3600) : 0
	const minutes = Math.floor(total / 60) - hours * 60
	const width = hours || (!isDelta && clock === 'padded') ? 2 : 1
	return `${sign}${hours ? hours + ':' : ''}${String(minutes).padStart(width, '0')}:${String(remainder).padStart(2, '0')}.${fraction}`
}
