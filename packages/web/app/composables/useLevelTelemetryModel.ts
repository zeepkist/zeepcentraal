import type { Zc_LevelStatisticsQuery } from '@zeepkist/graphql/generated'
import type { Ref } from 'vue'

import { useTelemetryFormatting } from '~/composables/useTelemetryFormatting'
import type {
	DashboardChartEntry,
	DashboardStatisticsMetric,
	RecordTelemetryModel,
} from '~/types/app'

export function useRecordTelemetryModel(
	statistics: Ref<Zc_LevelStatisticsQuery | undefined>,
	scope: 'level' | 'user' | 'record' = 'level',
) {
	const { t } = useAppI18n()
	const {
		numeric,
		formatDistance,
		formatDuration,
		formatCount,
		formatSpeed,
		formatGforce,
		totalEntries,
		telemetryEntries,
	} = useTelemetryFormatting()

	const scopeT = (key: string) => {
		const prefix =
			scope === 'user'
				? 'users.profile.telemetry'
				: scope === 'record'
					? 'pages.recordDetail.telemetry'
					: 'levels.detail.stats'
		return t(`${prefix}.${key}`)
	}

	return computed<RecordTelemetryModel>(() => {
		const data = statistics.value
		const all = data?.allStatistics
		const aggregates = data?.v6Statistics?.aggregates
		const sum = aggregates?.sum
		const average = aggregates?.average
		const max = aggregates?.max
		const {
			surfaceDistance,
			surfaceTime,
			movementDistance,
			movementTime,
			wheels,
			steering,
			actions,
		} = telemetryEntries(sum)
		const chart = (
			key: string,
			title: string,
			description: string,
			icon: DashboardStatisticsMetric['icon'],
			entries: DashboardChartEntry[],
			formatter: (value: number) => string,
		) => ({
			key,
			title,
			description,
			icon,
			entries,
			totalLabel: formatter(totalEntries(entries)),
		})

		return {
			minimumVersionLabel: t('dashboard.totals.period.minimumVersion'),
			emptyLabel: scopeT('empty'),
			unavailableLabel:
				scope === 'record' ? t('common.notAvailable') : t('common.unavailable'),
			overviewMetrics: [
				{
					key: 'distance',
					label: scopeT('totalDistance'),
					value: formatDistance(numeric(all?.aggregates?.sum?.distance)),
					icon: 'route',
				},
				{
					key: 'runs',
					label: scopeT('submittedRuns'),
					value: formatCount(numeric(all?.totalCount)),
					icon: 'flag-3',
				},
				{
					key: 'telemetry-runs',
					label: scopeT('telemetryRuns'),
					value: formatCount(numeric(data?.v6Statistics?.totalCount)),
					icon: 'ghost-2',
				},
				{
					key: 'time',
					label: scopeT('totalTime'),
					value: formatDuration(numeric(sum?.time)),
					icon: 'clock',
				},
				{
					key: 'average-speed',
					label: t('dashboard.totals.averageSpeed.title'),
					value: formatSpeed(average?.averageSpeed),
					icon: 'gauge',
				},
				{
					key: 'max-speed',
					label: scopeT('maxSpeed'),
					value: formatSpeed(max?.maxSpeed),
					icon: 'gauge',
				},
				{
					key: 'average-g',
					label: t('dashboard.totals.averageGforce.title'),
					value: formatGforce(average?.averageGforce),
					icon: 'arrow-narrow-down-dashed',
				},
				{
					key: 'max-g',
					label: scopeT('maxGforce'),
					value: formatGforce(max?.maxGforce),
					icon: 'arrow-narrow-down-dashed',
				},
			],
			charts: [
				chart(
					'surface-distance',
					t('dashboard.totals.surfaceDistance.title'),
					`${scopeT('surfaceDistance')} ${t('dashboard.totals.surfaces.unknownDescription')}`,
					'road',
					surfaceDistance,
					formatDistance,
				),
				chart(
					'surface-time',
					t('dashboard.totals.surfaceTime.title'),
					`${scopeT('surfaceTime')} ${t('dashboard.totals.surfaces.unknownDescription')}`,
					'hourglass',
					surfaceTime,
					formatDuration,
				),
				chart(
					'movement-distance',
					t('dashboard.totals.movementDistance.title'),
					scopeT('movementDistance'),
					'wind',
					movementDistance,
					formatDistance,
				),
				chart(
					'movement-time',
					t('dashboard.totals.movementTime.title'),
					scopeT('movementTime'),
					'clock',
					movementTime,
					formatDuration,
				),
				chart(
					'wheels',
					t('dashboard.totals.wheelDistance.title'),
					scopeT('wheelDistance'),
					'wheel',
					wheels,
					formatDistance,
				),
			],
			driverInputs: {
				title: t('dashboard.totals.actions.title'),
				description: scopeT('driverInputs'),
				icon: 'steering-wheel',
				steering,
				steeringTotalLabel: formatCount(totalEntries(steering)),
				actions,
			},
		}
	})
}

export const useLevelTelemetryModel = useRecordTelemetryModel
