import type { UnsoapedMetric } from './story-schema'

const number = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 })
const preciseTime = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 3 })
const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' })
const suffixes = {
	count: '',
	percent: '%',
	hours: ' h',
	seconds: ' s',
	km: ' km',
	'km/h': ' km/h',
	ratio: '×',
}

export function formatMetric({ unit, value }: UnsoapedMetric) {
	if (unit === 'date') return date.format(new Date(value))
	if (unit === 'text') return value
	if (unit === 'rank') return `#${number.format(value)}`
	if (unit === 'milliseconds') {
		return value < 1000 ? `${number.format(value)} ms` : `${preciseTime.format(value / 1000)} s`
	}
	return number.format(value) + suffixes[unit]
}
