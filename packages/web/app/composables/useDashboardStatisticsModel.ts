import type { Zc_DashboardStatisticsQuery } from '@zeepkist/graphql/generated'
import type { Ref } from 'vue'

import { useTelemetryFormatting } from '~/composables/useTelemetryFormatting'
import type { DashboardChartEntry, DashboardStatisticsModel } from '~/types/app'

export function useDashboardStatisticsModel(
	statistics: Ref<Zc_DashboardStatisticsQuery | undefined>,
	currentMonth: Ref<string>,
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

	const statisticsModel = computed<DashboardStatisticsModel>(() => {
		const data = statistics.value
		const allTime = data?.allTimeStatistics?.aggregates?.sum
		const day = data?.dayStatistics?.aggregates?.sum
		const month = data?.monthStatistics?.aggregates?.sum
		const v6Day = data?.v6DayStatistics?.aggregates
		const v6Month = data?.v6MonthStatistics?.aggregates
		const periodData = <T>(today: T, monthValue: T) => ({ today, month: monthValue })

		const today = telemetryEntries(v6Day?.sum)
		const monthEntries = telemetryEntries(v6Month?.sum)
		const surfaceDistanceData = periodData(today.surfaceDistance, monthEntries.surfaceDistance)
		const surfaceTimeData = periodData(today.surfaceTime, monthEntries.surfaceTime)
		const movementDistanceData = periodData(
			today.movementDistance,
			monthEntries.movementDistance,
		)
		const movementTimeData = periodData(today.movementTime, monthEntries.movementTime)
		const wheelData = periodData(today.wheels, monthEntries.wheels)
		const steeringData = periodData(today.steering, monthEntries.steering)
		const chartTotal = (
			data: { today: DashboardChartEntry[]; month: DashboardChartEntry[] },
			formatter: (value: number) => string,
		) => periodData(formatter(totalEntries(data.today)), formatter(totalEntries(data.month)))

		return {
			distanceMetrics: [
				{
					key: 'total',
					label: t('dashboard.totals.distance.total'),
					value: formatDistance(numeric(allTime?.distance)),
					icon: 'route',
				},
				{
					key: 'today',
					label: t('dashboard.totals.distance.today'),
					value: formatDistance(numeric(day?.distance)),
					icon: 'clock-24',
				},
				{
					key: 'month',
					label: t('dashboard.totals.distance.month', { month: currentMonth.value }),
					value: formatDistance(numeric(month?.distance)),
					icon: 'calendar-stats',
				},
			],
			periodSelectorLabel: t('dashboard.totals.period.title'),
			periodDescription: t('dashboard.totals.period.description'),
			minimumVersionLabel: t('dashboard.totals.period.minimumVersion'),
			todayLabel: t('dashboard.totals.period.today'),
			monthLabel: currentMonth.value,
			emptyLabel: t('dashboard.totals.empty'),
			charts: [
				{
					key: 'surface-distance',
					title: t('dashboard.totals.surfaceDistance.title'),
					description: `${t('dashboard.totals.surfaceDistance.description')} ${t('dashboard.totals.surfaces.unknownDescription')}`,
					icon: 'road',
					data: surfaceDistanceData,
					total: chartTotal(surfaceDistanceData, formatDistance),
				},
				{
					key: 'surface-time',
					title: t('dashboard.totals.surfaceTime.title'),
					description: `${t('dashboard.totals.surfaceTime.description')} ${t('dashboard.totals.surfaces.unknownDescription')}`,
					icon: 'hourglass',
					data: surfaceTimeData,
					total: chartTotal(surfaceTimeData, formatDuration),
				},
				{
					key: 'movement-distance',
					title: t('dashboard.totals.movementDistance.title'),
					description: t('dashboard.totals.movementDistance.description'),
					icon: 'wind',
					data: movementDistanceData,
					total: chartTotal(movementDistanceData, formatDistance),
				},
				{
					key: 'movement-time',
					title: t('dashboard.totals.movementTime.title'),
					description: t('dashboard.totals.movementTime.description'),
					icon: 'clock',
					data: movementTimeData,
					total: chartTotal(movementTimeData, formatDuration),
				},
				{
					key: 'wheels',
					title: t('dashboard.totals.wheelDistance.title'),
					description: t('dashboard.totals.wheelDistance.description'),
					icon: 'steering-wheel',
					data: wheelData,
					total: chartTotal(wheelData, formatDistance),
				},
			],
			averageSpeed: {
				title: t('dashboard.totals.averageSpeed.title'),
				description: t('dashboard.totals.averageSpeed.description'),
				data: periodData(
					formatSpeed(v6Day?.average?.averageSpeed),
					formatSpeed(v6Month?.average?.averageSpeed),
				),
			},
			averageGforce: {
				title: t('dashboard.totals.averageGforce.title'),
				description: t('dashboard.totals.averageGforce.description'),
				data: periodData(
					formatGforce(v6Day?.average?.averageGforce),
					formatGforce(v6Month?.average?.averageGforce),
				),
			},
			driverInputs: {
				title: t('dashboard.totals.actions.title'),
				description: t('dashboard.totals.actions.description'),
				icon: 'steering-wheel',
				steering: steeringData,
				steeringTotal: chartTotal(steeringData, formatCount),
				actions: periodData(today.actions, monthEntries.actions),
			},
		}
	})

	return statisticsModel
}
