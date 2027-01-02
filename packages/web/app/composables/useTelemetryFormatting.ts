import type { Zc_DashboardV6StatisticAggregatesFragment } from '@zeepkist/graphql/generated'

import type { DashboardChartEntry, DashboardStatisticsMetric } from '~/types/app'
import { getNumberFormatter } from '~/utils/intlFormatters'

type StatisticSum = NonNullable<Zc_DashboardV6StatisticAggregatesFragment['sum']>

export function useTelemetryFormatting() {
	const { t, locale } = useAppI18n()
	const numberFormat = computed(() => getNumberFormatter(locale.value))
	const oneDecimal = computed(() => getNumberFormatter(locale.value, 'one-decimal'))
	const twoDecimals = computed(() => getNumberFormatter(locale.value, 'two-decimal'))

	const surfaceDefinitions = [
		{
			key: 'tarmac',
			label: () => t('dashboard.totals.surfaces.tarmac'),
			color: '#64748b',
			distanceField: 'distanceOnTarmac',
			timeField: 'timeOnTarmac',
		},
		{
			key: 'grass',
			label: () => t('dashboard.totals.surfaces.grass'),
			color: '#22c55e',
			distanceField: 'distanceOnGrass',
			timeField: 'timeOnGrass',
		},
		{
			key: 'sand',
			label: () => t('dashboard.totals.surfaces.sand'),
			color: '#f59e0b',
			distanceField: 'distanceOnSand',
			timeField: 'timeOnSand',
		},
		{
			key: 'soap',
			label: () => t('dashboard.totals.surfaces.soap'),
			color: '#ec4899',
			distanceField: 'distanceOnSoap',
			timeField: 'timeOnSoap',
		},
		{
			key: 'wood',
			label: () => t('dashboard.totals.surfaces.wood'),
			color: '#a16207',
			distanceField: 'distanceOnWood',
			timeField: 'timeOnWood',
		},
		{
			key: 'mud',
			label: () => t('dashboard.totals.surfaces.mud'),
			color: '#78350f',
			distanceField: 'distanceOnMud',
			timeField: 'timeOnMud',
		},
		{
			key: 'ice1',
			label: () => t('dashboard.totals.surfaces.ice1'),
			color: '#0284c7',
			distanceField: 'distanceOnIce1',
			timeField: 'timeOnIce1',
		},
		{
			key: 'ice2',
			label: () => t('dashboard.totals.surfaces.ice2'),
			color: '#38bdf8',
			distanceField: 'distanceOnIce2',
			timeField: 'timeOnIce2',
		},
		{
			key: 'ice3',
			label: () => t('dashboard.totals.surfaces.ice3'),
			color: '#7dd3fc',
			distanceField: 'distanceOnIce3',
			timeField: 'timeOnIce3',
		},
		{
			key: 'unknown',
			label: () => t('dashboard.totals.surfaces.unknown'),
			color: '#94a3b8',
			distanceField: 'distanceOnUnknown',
			timeField: 'timeOnUnknown',
		},
	] as const

	const numeric = (value: unknown) => Number(value ?? 0)
	const formatDistance = (metres: number) =>
		Math.abs(metres) < 1000
			? `${twoDecimals.value.format(metres)} ${t('dashboard.totals.units.metres')}`
			: `${twoDecimals.value.format(metres / 1000)} ${t('dashboard.totals.units.kilometres')}`
	const formatDuration = (seconds: number) =>
		seconds >= 3600
			? `${twoDecimals.value.format(seconds / 3600)} ${t('dashboard.totals.units.hours')}`
			: seconds >= 60
				? `${twoDecimals.value.format(seconds / 60)} ${t('dashboard.totals.units.minutes')}`
				: `${twoDecimals.value.format(seconds)} ${t('dashboard.totals.units.seconds')}`
	const formatSpeed = (value: unknown) =>
		`${oneDecimal.value.format(numeric(value))} ${t('dashboard.totals.units.kilometresPerHour')}`
	const formatGforce = (value: unknown) =>
		`${twoDecimals.value.format(numeric(value))} ${t('dashboard.totals.units.g')}`
	const formatCount = (value: number) => numberFormat.value.format(value)
	const totalEntries = (entries: DashboardChartEntry[]) =>
		entries.reduce((total, entry) => total + entry.value, 0)
	const chartEntry = (
		key: string,
		label: string,
		value: number,
		color: string,
		formattedValue: string,
	): DashboardChartEntry => ({ key, label, value, color, formattedValue })

	const movementDefinitions = [
		{
			key: 'ground',
			label: () => t('dashboard.totals.movement.ground'),
			color: '#facc15',
			distanceField: 'distanceOnGround',
			timeField: 'timeOnGround',
		},
		{
			key: 'air',
			label: () => t('dashboard.totals.movement.air'),
			color: '#38bdf8',
			distanceField: 'distanceInAir',
			timeField: 'timeInAir',
		},
		{
			key: 'ragdoll',
			label: () => t('dashboard.totals.movement.ragdoll'),
			color: '#f43f5e',
			distanceField: 'distanceRagdoll',
			timeField: 'timeRagdoll',
		},
	] as const

	function wheelEntries(sum?: StatisticSum | null): DashboardChartEntry[] {
		const values = [
			numeric(sum?.distanceOn4Wheels),
			numeric(sum?.distanceOn3Wheels),
			numeric(sum?.distanceOn2Wheels),
			numeric(sum?.distanceOn1Wheel),
		]
		const noWheels = Math.max(
			numeric(sum?.distance) - values.reduce((total, value) => total + value, 0),
			0,
		)
		return [
			chartEntry(
				'four',
				t('dashboard.totals.wheels.four'),
				values[0] ?? 0,
				'#facc15',
				formatDistance(values[0] ?? 0),
			),
			chartEntry(
				'three',
				t('dashboard.totals.wheels.three'),
				values[1] ?? 0,
				'#a3e635',
				formatDistance(values[1] ?? 0),
			),
			chartEntry(
				'two',
				t('dashboard.totals.wheels.two'),
				values[2] ?? 0,
				'#22c55e',
				formatDistance(values[2] ?? 0),
			),
			chartEntry(
				'one',
				t('dashboard.totals.wheels.one'),
				values[3] ?? 0,
				'#38bdf8',
				formatDistance(values[3] ?? 0),
			),
			chartEntry(
				'zero',
				t('dashboard.totals.wheels.zero'),
				noWheels,
				'#f43f5e',
				formatDistance(noWheels),
			),
		]
	}

	function steeringEntries(sum?: StatisticSum | null): DashboardChartEntry[] {
		const left = numeric(sum?.turnLeftCount)
		const right = numeric(sum?.turnRightCount)
		return [
			chartEntry(
				'left',
				t('dashboard.totals.steering.left'),
				left,
				'#facc15',
				formatCount(left),
			),
			chartEntry(
				'right',
				t('dashboard.totals.steering.right'),
				right,
				'#38bdf8',
				formatCount(right),
			),
		]
	}

	function actionMetrics(sum?: StatisticSum | null): DashboardStatisticsMetric[] {
		return [
			{
				key: 'arms',
				label: t('dashboard.totals.actions.arms'),
				value: formatCount(numeric(sum?.armsUpCount)),
				icon: 'arrow-down-from-arc',
			},
			{
				key: 'brakes',
				label: t('dashboard.totals.actions.brakes'),
				value: formatCount(numeric(sum?.brakeCount)),
				icon: 'hand-stop',
			},
			{
				key: 'horns',
				label: t('dashboard.totals.actions.horns'),
				value: formatCount(numeric(sum?.hornCount)),
				icon: 'volume',
			},
		]
	}

	function telemetryEntries(sum?: StatisticSum | null) {
		function entries(
			definitions: typeof surfaceDefinitions | typeof movementDefinitions,
			field: 'distanceField' | 'timeField',
		) {
			const format = field === 'distanceField' ? formatDistance : formatDuration
			return definitions.map((definition) => {
				const value = numeric(sum?.[definition[field]])
				return chartEntry(
					definition.key,
					definition.label(),
					value,
					definition.color,
					format(value),
				)
			})
		}

		return {
			surfaceDistance: entries(surfaceDefinitions, 'distanceField'),
			surfaceTime: entries(surfaceDefinitions, 'timeField'),
			movementDistance: entries(movementDefinitions, 'distanceField'),
			movementTime: entries(movementDefinitions, 'timeField'),
			wheels: wheelEntries(sum),
			steering: steeringEntries(sum),
			actions: actionMetrics(sum),
		}
	}
	return {
		numeric,
		formatDistance,
		formatDuration,
		formatCount,
		formatSpeed,
		formatGforce,
		totalEntries,
		telemetryEntries,
	}
}
