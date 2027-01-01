import { formatTime } from '../../utils/recordTime'
import type { UnsoapedMetric } from './story-schema'

const number = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 })
const speed = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 3 })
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
	if (seconds >= 3_600) return `${number.format(seconds / 3_600)} hr`
	if (seconds >= 60) return `${number.format(seconds / 60)} min`
	if (seconds > 0.09999 || seconds === 0) return `${number.format(seconds)} s`
	if (seconds > 9.999e-5) return `${number.format(seconds * 1e3)} ms`
	if (seconds > 9.999e-8) return `${number.format(seconds * 1e6)} μs`
	return `${number.format(seconds * 1e9)} ns`
}

export function formatMetric({ unit, value }: UnsoapedMetric): string {
	if (unit === 'date-range') return value.map((iso) => day.format(new Date(iso))).join(' – ')
	if (unit === 'years') return `${number.format(value)} ${value === 1 ? 'year' : 'years'}`
	if (unit === 'seconds') return formatDuration(value)
	if (unit === 'hours') return formatDuration(value * 3_600)
	if (unit === 'date') return date.format(new Date(value))
	if (unit === 'record-time') return formatTime(value)
	if (unit === 'text') return value
	if (unit === 'km/h') return `${speed.format(value)} km/h`
	if (unit === 'block-id') return `Block #${value}`
	if (unit === 'rank') return `#${number.format(value)}`
	if (unit === 'milliseconds') return formatDuration(value / 1000)
	return number.format(value) + suffixes[unit]
}

const percentile = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 })
const smallPercentile = new Intl.NumberFormat('en-GB', {
	maximumSignificantDigits: 1,
	roundingMode: 'ceil',
})

export function formatAwardMetric(metric: UnsoapedMetric, isStanding: boolean): string {
	if (isStanding && metric.unit === 'percent') {
		const formatter = metric.value < 0.1 ? smallPercentile : percentile
		return `Top ${formatter.format(metric.value)}%`
	}
	if (metric.unit === 'hours') {
		return metric.value < 1
			? `${Math.round(metric.value * 60)} min`
			: `${number.format(Math.round(metric.value))} hr`
	}
	if (metric.unit === 'km/h' || metric.unit === 'km' || metric.unit === 'percent')
		return formatMetric({ ...metric, value: Math.round(metric.value) })
	return formatMetric(metric)
}
