import type { UnsoapedMetric } from './story-schema'

const number = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 })
const speed = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 3 })
const preciseTime = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 6 })
const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' })
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const suffixes = {
	count: '',
	percent: '%',
	km: ' km',
	ratio: '×',
}

function formatDuration(seconds: number) {
	if (seconds >= 2_592_000) return `${number.format(seconds / 2_592_000)} mo`
	if (seconds >= 86_400) return `${number.format(seconds / 86_400)} d`
	if (seconds >= 3_600) return `${number.format(seconds / 3_600)} h`
	if (seconds >= 60) return `${number.format(seconds / 60)} min`
	return `${preciseTime.format(seconds)} s`
}

export function formatMetric({ unit, value }: UnsoapedMetric) {
	if (unit === 'date-range') return value.map((iso) => day.format(new Date(iso))).join(' – ')
	if (unit === 'years') return `${number.format(value)} ${value === 1 ? 'year' : 'years'}`
	if (unit === 'seconds') return formatDuration(value)
	if (unit === 'hours') return formatDuration(value * 3_600)
	if (unit === 'date') return date.format(new Date(value))
	if (unit === 'text') return value
	if (unit === 'km/h') return `${speed.format(value)} km/h`
	if (unit === 'block-id') return `Block #${value}`
	if (unit === 'rank') return `#${number.format(value)}`
	if (unit === 'milliseconds') return formatDuration(value / 1000)
	return number.format(value) + suffixes[unit]
}
