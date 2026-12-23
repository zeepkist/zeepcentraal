<template>
	<div class="space-y-4" :inert="pending || undefined">
		<div
			v-for="series in seriesModels"
			:key="series.group"
			class="rounded-2xl border border-border bg-linear-to-br from-card to-primary/5 p-3 sm:p-4"
		>
			<div class="mb-2 flex flex-wrap items-start justify-between gap-3">
				<div>
					<h3 class="font-bold text-highlighted">{{ series.title }}</h3>
					<p class="mt-1 text-xs text-muted-foreground">{{ series.description }}</p>
				</div>
				<ChartSeriesTabs
					v-if="series.group === 'points'"
					:model-value="pointsSeries"
					:label="labels.pointsToggleLabel"
					:options="pointsOptions"
					@update:model-value="selectPointsSeries"
				/>
				<ChartSeriesTabs
					v-else
					:model-value="standingSeries"
					:label="labels.standingToggleLabel"
					:options="standingOptions"
					@update:model-value="selectStandingSeries"
				/>
			</div>
			<div class="relative h-[220px]">
				<ChartLoadingSpinner
					v-if="pending || !hydrated || (series.secondary && secondaryPending)"
					:label="labels.loading"
				/>
				<LineChart
					v-else
					:data="series.data"
					:categories="{ value: { name: series.title, color: series.color } }"
					:y-domain="series.axis?.domain"
					:y-explicit-ticks="series.axis?.ticks"
					:padding="chartPadding"
					:height="220"
					:x-formatter="(index: number) => formatDate(series.data[index]?.date)"
					:y-formatter="series.inverted ? formatRankTick : formatCompactTick"
					:line-width="3"
					:hide-legend="true"
					:duration="duration"
				>
					<template #tooltip="{ values }">
						<DashboardChartTooltip
							:entries="tooltipEntries(values, series)"
							:title="tooltipTitle(values)"
							:show-percentage="false"
						/>
					</template>
				</LineChart>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import type {
	DashboardChartEntry,
	UserCareerHistoryPoint,
	UserCareerSecondaryHistoryPoint,
} from '~/types/app'
import type { TablerIconName } from '~/utils/icons'
import { getDateTimeFormatter, getNumberFormatter } from '~/utils/intlFormatters'
import { getEvenlySpacedYAxis, getLineChartYDomain } from '~/utils/lineChartDomain'
import {
	createUserCareerAxisFormatter,
	getUserCareerPointsAxis,
	getUserCareerRankAxis,
} from '~/utils/userCareerHistory'

type PointsSeries = 'rankedPoints' | 'totalPoints'
type StandingSeries = 'rank' | 'worldRecords'

const props = defineProps<{
	pending?: boolean
	history: UserCareerHistoryPoint[]
	secondaryHistory: UserCareerSecondaryHistoryPoint[]
	secondaryPending: boolean
	secondaryReady: boolean
	labels: {
		rankedPoints: string
		rankedPointsDescription: string
		totalPoints: string
		totalPointsDescription: string
		rank: string
		rankDescription: string
		worldRecords: string
		worldRecordsDescription: string
		pointsToggleLabel: string
		standingToggleLabel: string
		loading: string
	}
}>()
const emit = defineEmits<{ 'activate-secondary': [] }>()
const { locale } = useAppI18n()
const number = computed(() => getNumberFormatter(locale.value))
const compactNumber = computed(() => createUserCareerAxisFormatter(locale.value))
const date = computed(() => getDateTimeFormatter(locale.value, 'medium-london'))
const duration = useMotionDuration(500)
const chartPadding = { top: 20, right: 5, bottom: 5, left: 5 }
const hydrated = ref(false)
const pointsSeries = ref<PointsSeries>('rankedPoints')
const standingSeries = ref<StandingSeries>('rank')

onMounted(() => {
	hydrated.value = true
})

const pointsOptions = computed<
	Array<{ value: PointsSeries; label: string; icon: TablerIconName; disabled?: boolean }>
>(() => [
	{ value: 'rankedPoints' as const, label: props.labels.rankedPoints, icon: 'chart-line' },
	{
		value: 'totalPoints' as const,
		label: props.labels.totalPoints,
		icon: 'sum',
	},
])

const standingOptions = computed<
	Array<{ value: StandingSeries; label: string; icon: TablerIconName; disabled?: boolean }>
>(() => [
	{ value: 'rank' as const, label: props.labels.rank, icon: 'laurel-wreath-1' },
	{
		value: 'worldRecords' as const,
		label: props.labels.worldRecords,
		icon: 'trophy',
	},
])

const seriesModels = computed(() =>
	[
		pointsSeries.value === 'rankedPoints'
			? {
					group: 'points' as const,
					key: 'rankedPoints',
					title: props.labels.rankedPoints,
					description: props.labels.rankedPointsDescription,
					color: '#facc15',
					inverted: false,
					secondary: false,
					data: props.history.map((point) => ({
						date: point.date,
						value: point.rankedPoints,
					})),
				}
			: {
					group: 'points' as const,
					key: 'totalPoints',
					title: props.labels.totalPoints,
					description: props.labels.totalPointsDescription,
					color: '#a855f7',
					inverted: false,
					secondary: true,
					data: props.secondaryHistory.map((point) => ({
						date: point.date,
						value: point.totalPoints,
					})),
				},
		standingSeries.value === 'rank'
			? {
					group: 'standing' as const,
					key: 'rank',
					title: props.labels.rank,
					description: props.labels.rankDescription,
					color: '#38bdf8',
					inverted: true,
					secondary: false,
					data: props.history.flatMap((point) =>
						point.rank == null ? [] : [{ date: point.date, value: -point.rank }],
					),
				}
			: {
					group: 'standing' as const,
					key: 'worldRecords',
					title: props.labels.worldRecords,
					description: props.labels.worldRecordsDescription,
					color: '#f43f5e',
					inverted: false,
					secondary: true,
					data: props.secondaryHistory.map((point) => ({
						date: point.date,
						value: point.worldRecords,
					})),
				},
	].map((series) => {
		if (series.group === 'points')
			return { ...series, axis: getUserCareerPointsAxis(series.data) }
		const domain = getLineChartYDomain(series.data, ['value'], 10)
		if (!domain) return { ...series, axis: undefined }
		const axis = series.inverted
			? getUserCareerRankAxis(domain)
			: getEvenlySpacedYAxis(domain, 10)
		return { ...series, axis }
	}),
)

function selectPointsSeries(value: PointsSeries) {
	pointsSeries.value = value
	if (value === 'totalPoints' && !props.secondaryReady) emit('activate-secondary')
}

function selectStandingSeries(value: StandingSeries) {
	standingSeries.value = value
	if (value === 'worldRecords' && !props.secondaryReady) emit('activate-secondary')
}

function formatDate(value?: string) {
	return value ? date.value.format(new Date(value)) : ''
}

function formatCompactTick(value: number | Date) {
	return typeof value === 'number' ? compactNumber.value.format(value) : ''
}

function formatRankTick(value: number | Date) {
	return typeof value === 'number' && Number.isInteger(value) && value < 0
		? `#${compactNumber.value.format(Math.abs(value))}`
		: ''
}

function tooltipTitle(values: unknown) {
	const value = values as { date?: unknown } | null
	return typeof value?.date === 'string' ? formatDate(value.date) : ''
}

function tooltipEntries(
	values: unknown,
	series: (typeof seriesModels.value)[number],
): DashboardChartEntry[] {
	const value = values as { value?: unknown } | null
	if (typeof value?.value !== 'number') return []
	const displayValue = series.inverted ? Math.abs(value.value) : value.value
	return [
		{
			key: series.key,
			label: series.title,
			value: displayValue,
			color: series.color,
			formattedValue: series.inverted
				? `#${number.value.format(displayValue)}`
				: number.value.format(displayValue),
		},
	]
}
</script>
